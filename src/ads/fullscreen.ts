import { canShowAppOpen, canShowFullscreenAd, canShowInterstitial } from '../ad-gate';
import { adCaps } from './remoteConfig';
import { isFirstAdSession } from './session';

type Ctx = { entitled: boolean; onboarding: boolean; paywallVisible: boolean; alarmActive: boolean; lastPaywallClosedAt: number | null };
const ctx: Ctx = { entitled: false, onboarding: true, paywallVisible: false, alarmActive: false, lastPaywallClosedAt: null };
let lastFullscreenAt: number | null = null;
let shownThisSession = 0;
let showing = false;

/** Updated from App.tsx. Closing a paywall stamps the 60s quiet period. */
export function setAdContext(patch: Partial<Omit<Ctx, 'lastPaywallClosedAt'>>): void {
  if (patch.paywallVisible === false && ctx.paywallVisible) ctx.lastPaywallClosedAt = Date.now();
  Object.assign(ctx, patch);
}
export const getAdContext = (): Readonly<Ctx> => ctx;
export const setFullScreenAdShowing = (v: boolean) => { showing = v; };
export function recordFullscreenShown(): void { lastFullscreenAt = Date.now(); shownThisSession += 1; }

const base = () => ({
  entitled: ctx.entitled,
  onboarding: ctx.onboarding,
  paywallVisible: ctx.paywallVisible,
  alarmActive: ctx.alarmActive,
  lastPaywallClosedAt: ctx.lastPaywallClosedAt,
  lastFullscreenAt,
  shownThisSession,
  now: Date.now(),
  caps: adCaps(),
});

export const interstitialAllowed = () => canShowInterstitial({ ...base(), isFirstSession: isFirstAdSession() });
export const appOpenAllowed = () => !showing && canShowAppOpen({ ...base(), isFirstLaunch: isFirstAdSession() });
export const fullscreenAllowedNow = () => canShowFullscreenAd(base());
