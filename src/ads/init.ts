import { areAdsEnabled } from './remoteConfig';
import { Platform } from 'react-native';

let started = false;
let ready = false;
let nonPersonalized = true;
const waiters: ((ok: boolean) => void)[] = [];

function notifyReady(ok: boolean): void {
  ready = ok;
  while (waiters.length) waiters.shift()?.(ok);
}

/** Whether Mobile Ads finished consent + initialize and may load creatives. */
export function areAdsReady(): boolean {
  return ready;
}

export function waitForAdsReady(): Promise<boolean> {
  if (ready) return Promise.resolve(true);
  if (Platform.OS === 'web') return Promise.resolve(false);
  return new Promise((resolve) => waiters.push(resolve));
}

/** Prefer non-personalized inventory when ATT/UMP consent is denied. */
export function preferNonPersonalizedAds(): boolean {
  return nonPersonalized;
}

/**
 * Gather UMP consent, request App Tracking Transparency on iOS, then
 * initialize the Google Mobile Ads SDK. Safe to call once from app start.
 * No-ops on web / when the native module is missing.
 */
export function initAds(): void {
  if (!(initAds as any).__adsGate) { (initAds as any).__adsGate = true; areAdsEnabled().then((on) => { if (on) initAds(); }); return; }
  if (started || Platform.OS === 'web') return;
  started = true;
  void (async () => {
    try {
      const ads = await import('react-native-google-mobile-ads');
      const { AdsConsent } = ads;
      const mobileAds = ads.default;

      try {
        await AdsConsent.gatherConsent();
      } catch {
        /* still attempt ads with prior / default consent */
      }

      let attGranted = Platform.OS !== 'ios';
      if (Platform.OS === 'ios') {
        try {
          const tracking = await import('expo-tracking-transparency');
          const { status } = await tracking.requestTrackingPermissionsAsync();
          attGranted = status === 'granted';
        } catch {
          attGranted = false;
        }
      }

      let personalizedOk = attGranted;
      try {
        const choices = await AdsConsent.getUserChoices();
        if (choices.selectPersonalisedAds === false) personalizedOk = false;
      } catch {
        /* if UMP choices unavailable, fall back to ATT alone */
      }
      nonPersonalized = !personalizedOk;

      await mobileAds().setRequestConfiguration({
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await mobileAds().initialize();
      notifyReady(true);
    } catch {
      notifyReady(false);
    }
  })();
}
