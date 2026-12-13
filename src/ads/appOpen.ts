
import { Platform } from 'react-native';
import { trackAdEvent } from '../analytics';
import { appOpenUnitId } from './config';
import { appOpenAllowed, recordFullscreenShown, setFullScreenAdShowing } from './fullscreen';
import { areAdsReady, preferNonPersonalizedAds, waitForAdsReady } from './init';

/** App-open ads expire after 4 hours (Google guidance). */
const MAX_AGE_MS = 4 * 60 * 60 * 1000;

let ad: { show: () => Promise<void> } | null = null;
let loadedAt = 0;
let loading = false;

async function preload(): Promise<void> {
  if (Platform.OS === 'web' || loading || ad) return;
  if (!areAdsReady()) {
    const ok = await waitForAdsReady();
    if (!ok) return;
  }
  loading = true;
  try {
    const { AppOpenAd, AdEventType } = await import('react-native-google-mobile-ads');
    const a = AppOpenAd.createForAdRequest(appOpenUnitId(), {
      requestNonPersonalizedAdsOnly: preferNonPersonalizedAds(),
    });
    await new Promise<void>((resolve) => {
      const offL = a.addAdEventListener(AdEventType.LOADED, () => {
        offL(); offE();
        ad = { show: () => a.show() };
        loadedAt = Date.now();
        resolve();
      });
      const offE = a.addAdEventListener(AdEventType.ERROR, () => {
        offL(); offE();
        ad = null;
        resolve();
      });
      a.load();
    });
  } catch {
    ad = null;
  } finally {
    loading = false;
  }
}

export function preloadAppOpen(entitled: boolean): void {
  if (entitled || Platform.OS === 'web') { ad = null; return; }
  void preload();
}

/**
 * Show an app-open ad on cold start (after the first launch) or when returning
 * from the background, if the shared full-screen cap allows it.
 */
export async function maybeShowAppOpen(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (!appOpenAllowed()) return false;
  if (ad && Date.now() - loadedAt > MAX_AGE_MS) ad = null;
  if (!ad) await preload();
  if (!ad || !appOpenAllowed()) return false;
  const show = ad.show;
  ad = null;
  try {
    setFullScreenAdShowing(true);
    await show();
    setFullScreenAdShowing(false);
    recordFullscreenShown();
    trackAdEvent('ad_shown_app_open');
    void preload();
    return true;
  } catch {
    setFullScreenAdShowing(false);
    void preload();
    return false;
  }
}
