import { Platform } from 'react-native';
import { type PaywallPlacement, paywallPlacementParams } from './paywall-analytics';

export type { PaywallPlacement } from './paywall-analytics';

type AnalyticsEvent =
  | { name: 'app_open' }
  | { name: 'onboarding_complete' }
  | { name: 'paywall_view'; placement: PaywallPlacement }
  | { name: 'trial_start'; product_id: string }
  | { name: 'purchase_attempt'; product_id: string }
  | { name: 'purchase_success'; product_id: string }
  | { name: 'purchase_fail'; product_id: string; reason?: string };

let enabled = false;
let logEventFn: ((name: string, params?: Record<string, string | number>) => Promise<void>) | null = null;

/** Enable analytics only when the native Firebase iOS config file is present at build time. */
export function configureAnalyticsFromBuild(hasGoogleServiceInfoPlist: boolean) {
  enabled = hasGoogleServiceInfoPlist;
}

export function analyticsReady() {
  return enabled;
}

async function ensureAnalytics() {
  if (!enabled || logEventFn) return logEventFn;
  try {
    const { getAnalytics, logEvent } = await import('@react-native-firebase/analytics');
    logEventFn = async (name, params) => {
      await logEvent(getAnalytics(), name, params);
    };
  } catch {
    enabled = false;
    logEventFn = null;
  }
  return logEventFn;
}

export async function trackAnalytics(event: AnalyticsEvent) {
  if (!enabled || Platform.OS === 'web') return;
  const log = await ensureAnalytics();
  if (!log) return;
  try {
    if (event.name === 'app_open') await log('app_open');
    else if (event.name === 'onboarding_complete') await log('onboarding_complete');
    else if (event.name === 'paywall_view') await log('paywall_view', paywallPlacementParams(event.placement));
    else if (event.name === 'trial_start') await log('trial_start', { product_id: event.product_id });
    else if (event.name === 'purchase_attempt') await log('purchase_attempt', { product_id: event.product_id });
    else if (event.name === 'purchase_success') await log('purchase_success', { product_id: event.product_id });
    else if (event.name === 'purchase_fail') await log('purchase_fail', { product_id: event.product_id, reason: event.reason ?? 'unknown' });
  } catch {
    // Analytics must never break app flows.
  }
}