import {
  deepLinkToSubscriptions,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  hasActiveSubscriptions,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  restorePurchases,
  isUserCancelledError,
  type Product,
  type ProductSubscription,
  type Purchase,
} from 'expo-iap';
import { currentEntitlementIOS, isEligibleForIntroOfferIOS } from 'expo-iap/build/modules/ios';
import { Platform } from 'react-native';
import {
  ALL_PRODUCT_IDS,
  OfferingPackage,
  PlanId,
  PlanOffer,
  PLANS,
  buildPlanOffers,
  isPurchaseCancelled,
  matchPackage,
} from './pricing';
import { trackAnalytics } from './analytics';

let ready = false;
let listenersAttached = false;
let onProChange: ((pro: boolean) => void) | null = null;

type PendingPurchase = {
  productId: string;
  resolve: (value: boolean) => void;
  reject: (error: Error) => void;
  hadTrial: boolean;
};

let pending: PendingPurchase | null = null;

export function purchasesReady() {
  return ready;
}

function isSubscriptionSku(sku: string) {
  return PLANS.some((plan) => plan.recurring && plan.productIds.some((id) => id === sku));
}

function purchaseGrantsPremium(purchase: Purchase) {
  return ALL_PRODUCT_IDS.includes(purchase.productId);
}

async function refreshPremiumFromStore(): Promise<boolean> {
  if (!ready) return false;
  try {
    const subIds = PLANS.filter((p) => p.recurring).flatMap((p) => p.productIds);
    if (subIds.length > 0 && (await hasActiveSubscriptions(subIds))) return true;
    const lifetimeId = PLANS.find((p) => !p.recurring)?.productIds[0];
    if (Platform.OS === 'ios' && lifetimeId) {
      const entitlement = await currentEntitlementIOS(lifetimeId);
      if (entitlement) return true;
    }
    const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
    return purchases.some((p) => purchaseGrantsPremium(p));
  } catch {
    return false;
  }
}

function isSubscriptionProduct(product: Product | ProductSubscription): product is ProductSubscription {
  return product.type === 'subs';
}

function productIntro(planRecurring: boolean, product: Product | ProductSubscription): OfferingPackage['product']['introPrice'] {
  if (!planRecurring || !isSubscriptionProduct(product)) return null;
  if (product.platform === 'ios') {
    const sub = product;
    const price = sub.introductoryPriceAsAmountIOS != null ? Number(sub.introductoryPriceAsAmountIOS) : null;
    if (price == null || Number.isNaN(price)) return null;
    return {
      price,
      periodUnit: String(sub.introductoryPriceSubscriptionPeriodIOS ?? 'DAY'),
      periodNumberOfUnits: Number(sub.introductoryPriceNumberOfPeriodsIOS ?? 0) || 0,
    };
  }
  const offer = product.subscriptionOffers?.find((o) => o.type === 'introductory');
  if (!offer || offer.price !== 0) return null;
  return {
    price: 0,
    periodUnit: String(offer.period?.unit ?? 'DAY').toUpperCase(),
    periodNumberOfUnits: offer.periodCount ?? 0,
  };
}

function toOffering(product: Product | ProductSubscription, introEligible: boolean | null): OfferingPackage {
  const plan = PLANS.find((p) => p.productIds.some((id) => id === product.id));
  return {
    identifier: product.id,
    packageType: plan?.packageType ?? (product.type === 'subs' ? 'SUBSCRIPTION' : 'LIFETIME'),
    introEligible,
    product: {
      priceString: product.displayPrice,
      price: product.price ?? null,
      introPrice: productIntro(!!plan?.recurring, product),
    },
  };
}

async function introEligibility(products: (Product | ProductSubscription)[]): Promise<Record<string, boolean | null>> {
  const out: Record<string, boolean | null> = {};
  if (Platform.OS !== 'ios') return out;
  for (const product of products) {
    if (!isSubscriptionProduct(product) || product.platform !== 'ios') continue;
    const groupId = product.subscriptionGroupIdIOS;
    if (!groupId) {
      out[product.id] = null;
      continue;
    }
    try {
      const eligible = await isEligibleForIntroOfferIOS(groupId);
      out[product.id] = eligible;
    } catch {
      out[product.id] = null;
    }
  }
  return out;
}

function attachListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  purchaseUpdatedListener((purchase) => {
    void (async () => {
      if (!purchaseGrantsPremium(purchase)) return;
      try {
        await finishTransaction({ purchase, isConsumable: false });
        const active = await refreshPremiumFromStore();
        onProChange?.(active);
        const waiter = pending;
        if (waiter && waiter.productId === purchase.productId) {
          pending = null;
          if (active) {
            void trackAnalytics({ name: 'purchase_success', product_id: purchase.productId });
            if (waiter.hadTrial) void trackAnalytics({ name: 'trial_start', product_id: purchase.productId });
            waiter.resolve(true);
          } else {
            void trackAnalytics({ name: 'purchase_fail', product_id: purchase.productId, reason: 'entitlement_missing' });
            waiter.reject(new Error('The purchase finished, but Pro is not active yet. Use Restore Purchases if you were charged.'));
          }
        }
      } catch (e) {
        const waiter = pending;
        if (waiter?.productId === purchase.productId) {
          pending = null;
          void trackAnalytics({ name: 'purchase_fail', product_id: purchase.productId, reason: e instanceof Error ? e.message : 'finish_failed' });
          waiter.reject(e instanceof Error ? e : new Error('Purchase could not be completed.'));
        }
      }
    })();
  });
  purchaseErrorListener((error) => {
    const waiter = pending;
    if (!waiter) return;
    if (isUserCancelledError(error) || isPurchaseCancelled(error)) {
      pending = null;
      waiter.resolve(false);
      return;
    }
    pending = null;
    void trackAnalytics({ name: 'purchase_fail', product_id: waiter.productId, reason: error.message });
    waiter.reject(new Error(error.message));
  });
}

export async function initPurchases(onChange: (pro: boolean) => void) {
  onProChange = onChange;
  try {
    const connected = await initConnection();
    ready = connected;
    attachListeners();
    const pro = connected ? await refreshPremiumFromStore() : false;
    onChange(pro);
  } catch {
    ready = false;
    onChange(false);
  }
}

export type LoadedPlans = { offers: PlanOffer[]; productIds: Map<PlanId, string>; loadError: string | null };

export async function loadPlanOffers(): Promise<LoadedPlans> {
  const empty = { offers: buildPlanOffers([]), productIds: new Map<PlanId, string>(), loadError: ready ? 'No products returned from the App Store.' : 'The in-app purchase store is not connected.' };
  if (!ready) return empty;
  try {
    const subSkus = PLANS.filter((p) => p.recurring).flatMap((p) => p.productIds);
    const inAppSkus = PLANS.filter((p) => !p.recurring).flatMap((p) => p.productIds);
    const [subs, inApp] = await Promise.all([
      subSkus.length ? fetchProducts({ skus: subSkus, type: 'subs' }) : Promise.resolve([] as ProductSubscription[]),
      inAppSkus.length ? fetchProducts({ skus: inAppSkus, type: 'in-app' }) : Promise.resolve([] as Product[]),
    ]);
    const products = [...(subs ?? []), ...(inApp ?? [])].filter((p): p is Product | ProductSubscription => !!p?.id);
    if (products.length === 0) {
      return { ...empty, loadError: empty.loadError };
    }
    const eligibility = await introEligibility(products);
    const adapted = products.map((product) => toOffering(product, eligibility[product.id] ?? null));
    const offers = buildPlanOffers(adapted);
    const productIds = new Map<PlanId, string>();
    for (const plan of PLANS) {
      const match = matchPackage(adapted, plan);
      if (match) productIds.set(plan.id, match.identifier);
    }
    const liveCount = offers.filter((o) => o.live).length;
  const loadError = liveCount === 0 ? 'No matching subscription products were found. Check App Store Connect product IDs.' : null;
    return { offers, productIds, loadError };
  } catch (e) {
    return { ...empty, loadError: e instanceof Error ? e.message : 'Could not load prices from the App Store.' };
  }
}

export async function purchaseProductId(productId: string, options?: { trialEligible?: boolean }): Promise<boolean> {
  if (!ready) return false;
  void trackAnalytics({ name: 'purchase_attempt', product_id: productId });
  return new Promise<boolean>((resolve, reject) => {
    pending = {
      productId,
      resolve,
      reject,
      hadTrial: !!options?.trialEligible,
    };
    const type = isSubscriptionSku(productId) ? 'subs' : 'in-app';
    requestPurchase({
      type,
      request: {
        apple: { sku: productId },
        google: { skus: [productId] },
      },
    }).catch((e) => {
      if (pending?.productId === productId) pending = null;
      if (isUserCancelledError(e) || isPurchaseCancelled(e)) {
        resolve(false);
        return;
      }
      void trackAnalytics({ name: 'purchase_fail', product_id: productId, reason: e instanceof Error ? e.message : 'request_failed' });
      reject(e instanceof Error ? e : new Error('Purchase could not start.'));
    });
  });
}

export async function openSubscriptionManagement() {
  if (!ready) return;
  try {
    await deepLinkToSubscriptions({ skuAndroid: PLANS.find((p) => p.recurring)?.productIds[0], packageNameAndroid: 'com.samay.alarmklock' });
  } catch {
    // User can manage subscriptions in system settings.
  }
}

export async function restore(): Promise<boolean> {
  if (!ready) return false;
  await restorePurchases();
  const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
  for (const purchase of purchases) {
    if (purchaseGrantsPremium(purchase)) {
      try {
        await finishTransaction({ purchase, isConsumable: false });
      } catch {
        // Already finished; continue checking entitlement.
      }
    }
  }
  const active = await refreshPremiumFromStore();
  onProChange?.(active);
  return active;
}