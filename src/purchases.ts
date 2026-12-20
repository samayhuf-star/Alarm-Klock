import Purchases, { CustomerInfo, INTRO_ELIGIBILITY_STATUS, LOG_LEVEL, PurchasesPackage } from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';
import { Platform } from 'react-native';
import { OfferingPackage, PlanId, PlanOffer, buildPlanOffers, isPurchaseCancelled, PLANS, matchPackage } from './pricing';

export const ENTITLEMENT = 'premium';
let ready = false;

export function purchasesReady() { return ready; }

const RC_ANDROID_FALLBACK = 'goog_vbWpLpxvfMMvCzDHhKQPDDtPNmA';
const RC_AMAZON_KEY = process.env.EXPO_PUBLIC_RC_AMAZON_KEY || 'amzn_nUyDjlJFIclIXMUtFcbCUxvQppq';

export function initPurchases(onChange: (pro: boolean) => void) {
  const store = (process.env.EXPO_PUBLIC_STORE || '').trim().toLowerCase();
  const useAmazon = Platform.OS === 'android' && (store === 'amazon' || process.env.EXPO_PUBLIC_USE_AMAZON === 'true');
  if (Platform.OS === 'android' && (store === 'samsung' || store === 'huawei')) { onChange(false); return; }
  const envKey = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_RC_IOS_KEY : process.env.EXPO_PUBLIC_RC_ANDROID_KEY;
  const key = Platform.OS === 'ios' ? envKey : (useAmazon ? RC_AMAZON_KEY : (envKey || RC_ANDROID_FALLBACK));
  if (!key) { onChange(false); return; }
  if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.DEBUG);
  Purchases.configure(useAmazon ? { apiKey: key, useAmazon: true } : { apiKey: key });
  ready = true;
  const apply = (i: CustomerInfo) => onChange(!!i.entitlements.active[ENTITLEMENT]);
  Purchases.addCustomerInfoUpdateListener(apply);
  Purchases.getCustomerInfo().then(apply).catch(() => onChange(false));
  Purchases.setAttributes({ app: 'alarm-klock' });
}

export type LoadedPlans = { offers: PlanOffer[]; packages: Map<PlanId, PurchasesPackage> };

function toOffering(pkg: PurchasesPackage, introEligible: boolean | null): OfferingPackage {
  const intro = pkg.product.introPrice;
  return {
    identifier: pkg.identifier,
    packageType: String(pkg.packageType),
    introEligible,
    product: {
      priceString: pkg.product.priceString,
      price: pkg.product.price,
      introPrice: intro ? {
        price: intro.price,
        periodUnit: String(intro.periodUnit),
        periodNumberOfUnits: intro.periodNumberOfUnits,
      } : null,
    },
  };
}

async function introEligibility(ids: string[]): Promise<Record<string, boolean | null>> {
  if (Platform.OS !== 'ios' || ids.length === 0) return {};
  try {
    const result = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids);
    const out: Record<string, boolean | null> = {};
    for (const id of ids) {
      const status = result[id]?.status;
      if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) out[id] = true;
      else if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE || status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS) out[id] = false;
      else out[id] = null;
    }
    return out;
  } catch {
    return {};
  }
}

export async function loadPlanOffers(): Promise<LoadedPlans> {
  if (!ready) return { offers: buildPlanOffers([]), packages: new Map() };
  try {
    const offerings = await Purchases.getOfferings();
    const available = offerings.current?.availablePackages ?? [];
    const eligibility = await introEligibility(available.map((pkg) => pkg.product.identifier));
    const adapted = available.map((pkg) => toOffering(pkg, eligibility[pkg.product.identifier] ?? null));
    const offers = buildPlanOffers(adapted);
    const packages = new Map<PlanId, PurchasesPackage>();
    for (const plan of PLANS) {
      const match = matchPackage(adapted, plan);
      if (!match) continue;
      const pkg = available.find((p) => p.identifier === match.identifier && String(p.packageType) === match.packageType);
      if (pkg) packages.set(plan.id, pkg);
    }
    return { offers, packages };
  } catch {
    return { offers: buildPlanOffers([]), packages: new Map() };
  }
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<boolean> {
  if (!ready) return false;
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    if (customerInfo.entitlements.active[ENTITLEMENT]) return true;
    throw new Error('The purchase finished, but Pro is not active yet. Use Restore Purchases if you were charged.');
  } catch (e) {
    if (isPurchaseCancelled(e)) return false;
    throw e;
  }
}

export async function openCustomerCenter() { if (ready) await RevenueCatUI.presentCustomerCenter(); }

export async function restore(): Promise<boolean> {
  if (!ready) return false;
  const info = await Purchases.restorePurchases();
  return !!info.entitlements.active[ENTITLEMENT];
}
