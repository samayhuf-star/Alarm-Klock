/** RevenueCat entitlement for every plan: `premium`.
 *  Packages are matched from the current offering by package type, then by identifier.
 *  Suggested store product ids are the App Store / Play products to attach to those packages.
 *  The client purchases the store package RevenueCat returns and does not filter on product id.
 */
export const PLANS = [
  {
    id: 'weekly',
    title: 'Weekly',
    packageType: 'WEEKLY',
    identifiers: ['weekly', '$rc_weekly', 'alarmklock_weekly'],
    productIds: ['com.samay.alarmklock.weekly'],
    fallbackPrice: '$2.99',
    fallbackAmount: 2.99,
    cadence: 'week',
    trialDays: 7,
    recurring: true,
  },
  {
    id: 'monthly',
    title: 'Monthly',
    packageType: 'MONTHLY',
    identifiers: ['monthly', '$rc_monthly', 'alarmklock_monthly'],
    productIds: ['com.samay.alarmklock.monthly'],
    fallbackPrice: '$5.99',
    fallbackAmount: 5.99,
    cadence: 'month',
    trialDays: 7,
    recurring: true,
  },
  {
    id: 'yearly',
    title: 'Yearly',
    packageType: 'ANNUAL',
    identifiers: ['yearly', 'annual', '$rc_annual', '$rc_yearly', 'alarmklock_yearly'],
    productIds: ['com.samay.alarmklock.yearly'],
    fallbackPrice: '$29.99',
    fallbackAmount: 29.99,
    cadence: 'year',
    trialDays: 7,
    recurring: true,
  },
  {
    id: 'lifetime',
    title: 'Lifetime',
    packageType: 'LIFETIME',
    identifiers: ['lifetime', '$rc_lifetime', 'alarmklock_lifetime'],
    productIds: ['com.samay.alarmklock.lifetime'],
    fallbackPrice: '$39.99',
    fallbackAmount: 39.99,
    cadence: 'once',
    trialDays: null,
    recurring: false,
  },
] as const;

export type Plan = (typeof PLANS)[number];
export type PlanId = Plan['id'];

export type StoreIntro = {
  price: number;
  periodUnit: string;
  periodNumberOfUnits: number;
} | null;

export type StoreProductInfo = {
  priceString: string;
  price?: number | null;
  introPrice?: StoreIntro;
};

export type OfferingPackage = {
  identifier: string;
  packageType: string;
  product: StoreProductInfo;
  /** true = this Apple ID can start the intro offer, false = already used, null = unknown. */
  introEligible?: boolean | null;
};

export type PlanOffer = {
  id: PlanId;
  title: string;
  priceString: string;
  priceAmount: number | null;
  cadence: Plan['cadence'];
  recurring: boolean;
  trialDays: number | null;
  detail: string;
  live: boolean;
  packageIdentifier: string | null;
};

const PER_YEAR: Record<string, number> = { week: 52, month: 12, year: 1 };

export function trialDaysFromIntro(intro: StoreIntro): number | null {
  if (!intro || intro.price !== 0) return null;
  const unit = intro.periodUnit.trim().toUpperCase();
  const n = intro.periodNumberOfUnits;
  if (!Number.isFinite(n) || n <= 0) return null;
  if (unit === 'DAY' || unit === 'DAYS') return n;
  if (unit === 'WEEK' || unit === 'WEEKS') return n * 7;
  return null;
}

export function resolveTrialDays(plan: Plan, product: StoreProductInfo | null, live: boolean, introEligible: boolean | null | undefined): number | null {
  if (!plan.recurring) return null;
  if (!live || !product) return plan.trialDays;
  const days = trialDaysFromIntro(product.introPrice ?? null);
  if (!days || introEligible === false) return null;
  return days;
}

export function matchPackage(packages: OfferingPackage[], plan: Plan): OfferingPackage | null {
  const byType = packages.find((p) => p.packageType.toUpperCase() === plan.packageType);
  if (byType) return byType;
  const ids = new Set(plan.identifiers.map((id) => id.toLowerCase()));
  return packages.find((p) => ids.has(p.identifier.toLowerCase())) ?? null;
}

export function planDetail(plan: Pick<Plan, 'recurring' | 'cadence'>, priceString: string, trialDays: number | null): string {
  if (!plan.recurring) return `One-time purchase of ${priceString}. No subscription and no free trial.`;
  if (trialDays) return `${trialDays}-day free trial for eligible new subscribers, then ${priceString}/${plan.cadence}. Renews automatically until you cancel.`;
  return `${priceString}/${plan.cadence}. Renews automatically until you cancel. No free trial on this plan.`;
}

export function purchaseCta(plan: { recurring: boolean; cadence: string; title: string }, priceString: string, trialDays: number | null): string {
  if (plan.recurring && trialDays) return `Start ${trialDays}-day free trial`;
  if (!plan.recurring) return `Continue with ${plan.title} · ${priceString}`;
  return `Subscribe · ${priceString}/${plan.cadence}`;
}

export function buildPlanOffers(packages: OfferingPackage[]): PlanOffer[] {
  return PLANS.map((plan) => {
    const match = matchPackage(packages, plan);
    const live = !!match;
    const priceString = match?.product.priceString || plan.fallbackPrice;
    const priceAmount = live ? (match?.product.price ?? null) : plan.fallbackAmount;
    const trialDays = resolveTrialDays(plan, match?.product ?? null, live, match?.introEligible);
    return {
      id: plan.id,
      title: plan.title,
      priceString,
      priceAmount: priceAmount ?? null,
      cadence: plan.cadence,
      recurring: plan.recurring,
      trialDays,
      detail: planDetail(plan, priceString, trialDays),
      live,
      packageIdentifier: match?.identifier ?? null,
    };
  });
}

export function bestValuePlanId(offers: PlanOffer[]): PlanId | null {
  const subs = offers.filter((o) => o.recurring && o.priceAmount != null && PER_YEAR[o.cadence]);
  if (subs.length < 2) return null;
  if (new Set(subs.map((o) => o.live)).size > 1) return null;
  let best: PlanOffer | null = null;
  let bestCost = Infinity;
  for (const offer of subs) {
    const cost = (offer.priceAmount as number) * PER_YEAR[offer.cadence];
    const cheaper = cost < bestCost - 0.001;
    const tiePreferYear = Math.abs(cost - bestCost) <= 0.001 && offer.id === 'yearly';
    if (!best || cheaper || tiePreferYear) {
      best = offer;
      bestCost = cost;
    }
  }
  return best?.id ?? null;
}

function joinAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function renewalDisclosure(offers: Pick<PlanOffer, 'title' | 'recurring' | 'trialDays'>[], store: 'ios' | 'android' = 'ios'): string {
  const subs = offers.filter((o) => o.recurring);
  const withTrial = subs.filter((o) => o.trialDays != null && o.trialDays > 0);
  let trialSentence: string;
  if (withTrial.length === 0) {
    trialSentence = 'The subscription prices shown are billed when you confirm. These plans do not include a free trial.';
  } else if (withTrial.length === subs.length && new Set(withTrial.map((o) => o.trialDays)).size === 1) {
    trialSentence = `${joinAnd(withTrial.map((o) => o.title))} include a ${withTrial[0].trialDays}-day free trial for eligible new subscribers. You are not charged during the trial.`;
  } else {
    trialSentence = `${joinAnd(withTrial.map((o) => o.title))} include the free trial shown on the plan. You are not charged during that trial.`;
  }
  return `${trialSentence} Payment is charged to your ${store === 'android' ? 'Google Play' : 'Apple ID'} account when you confirm a purchase. A subscription renews automatically at the price and period shown unless you cancel at least 24 hours before the trial or the current period ends. You can manage or cancel in your store account settings.${offers.some((o) => !o.recurring) ? ' Lifetime is a one-time purchase and does not renew.' : ''}`;
}

export function isPurchaseCancelled(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as { userCancelled?: boolean | null; code?: string | number };
  if (e.userCancelled === true) return true;
  const code = String(e.code ?? '');
  return code === '1' || code === 'PURCHASE_CANCELLED_ERROR';
}

/** Which paywall is showing. `main` sells the three subscriptions; `lifetime` is the Settings upgrade for paying subscribers only. */
export type PaywallVariant = 'main' | 'lifetime';

export function offersForVariant(offers: PlanOffer[], variant: PaywallVariant): PlanOffer[] {
  return variant === 'lifetime' ? offers.filter((o) => o.id === 'lifetime') : offers.filter((o) => o.recurring);
}

/** Lifetime owners have a non-expiring entitlement or a lifetime product id. */
export function isLifetimeEntitlement(e: { productIdentifier?: string | null; expirationDate?: string | null } | null | undefined): boolean {
  if (!e) return false;
  if (e.expirationDate == null) return true;
  return /life/i.test(e.productIdentifier ?? '');
}

/** Lifetime is offered only in Settings, and only to people who already pay for weekly, monthly or yearly. */
export const canOfferLifetimeUpgrade = (pro: boolean, lifetime: boolean) => pro && !lifetime;
