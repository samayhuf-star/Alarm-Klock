/**
 * Pure ad gating rules (no native imports, unit-tested in tests/ad-gate.test.ts).
 * Subscribers / Pro users never see ads. Full-screen ads the user did not opt into
 * (interstitial, app-open) share one cap: 1 per 3 minutes, 3 per session, never during
 * onboarding / a ringing alarm / a paywall or within 60s after a paywall closes.
 * Rewarded ads are opt-in only and do not count against the cap.
 */
export const FULLSCREEN_MIN_INTERVAL_MS = 3 * 60 * 1000;
export const FULLSCREEN_MAX_PER_SESSION = 3;
export const POST_PAYWALL_QUIET_MS = 60 * 1000;
export const REWARD_UNLOCK_MS = 24 * 60 * 60 * 1000;

export type AdCaps = {
  fullscreenMinIntervalMs: number;
  fullscreenMaxPerSession: number;
  postPaywallQuietMs: number;
  rewardUnlockMs: number;
};

export const DEFAULT_AD_CAPS: AdCaps = {
  fullscreenMinIntervalMs: FULLSCREEN_MIN_INTERVAL_MS,
  fullscreenMaxPerSession: FULLSCREEN_MAX_PER_SESSION,
  postPaywallQuietMs: POST_PAYWALL_QUIET_MS,
  rewardUnlockMs: REWARD_UNLOCK_MS,
};

export const shouldShowAds = (entitled: boolean) => !entitled;

export type FullscreenGateInput = {
  entitled: boolean;
  /** Onboarding / post-onboarding paywall still in progress. */
  onboarding: boolean;
  paywallVisible: boolean;
  /** An alarm is ringing or being previewed: never cover it with an ad. */
  alarmActive?: boolean;
  lastPaywallClosedAt: number | null;
  lastFullscreenAt: number | null;
  shownThisSession: number;
  now: number;
  caps?: Partial<AdCaps>;
};

export function canShowFullscreenAd(i: FullscreenGateInput): boolean {
  if (!shouldShowAds(i.entitled) || i.onboarding || i.paywallVisible || i.alarmActive) return false;
  const caps = { ...DEFAULT_AD_CAPS, ...(i.caps ?? {}) };
  if (i.lastPaywallClosedAt != null && i.now - i.lastPaywallClosedAt < caps.postPaywallQuietMs) return false;
  if (i.shownThisSession >= caps.fullscreenMaxPerSession) return false;
  if (i.lastFullscreenAt != null && i.now - i.lastFullscreenAt < caps.fullscreenMinIntervalMs) return false;
  return true;
}

/** Interstitials: never in the first session, otherwise the shared cap. */
export function canShowInterstitial(i: FullscreenGateInput & { isFirstSession: boolean }): boolean {
  return !i.isFirstSession && canShowFullscreenAd(i);
}

/** App-open ads: never on the first launch after install, otherwise the shared cap. */
export function canShowAppOpen(i: FullscreenGateInput & { isFirstLaunch: boolean }): boolean {
  return !i.isFirstLaunch && canShowFullscreenAd(i);
}

/** Rewarded is opt-in: free users, outside onboarding / paywall / ringing alarm. */
export function canOfferRewarded(i: { entitled: boolean; onboarding: boolean; paywallVisible: boolean; alarmActive?: boolean }): boolean {
  return shouldShowAds(i.entitled) && !i.onboarding && !i.paywallVisible && !i.alarmActive;
}

export const isRewardUnlockActive = (until: number | null, now: number) => until != null && now < until;

export const shouldShowBanner = (i: { entitled: boolean; onboarding: boolean; alarmActive?: boolean }) =>
  shouldShowAds(i.entitled) && !i.onboarding && !i.alarmActive;
