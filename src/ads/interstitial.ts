import { Platform } from 'react-native';
import { trackAdEvent } from '../analytics';
import { interstitialUnitId } from './config';
import { areAdsReady, preferNonPersonalizedAds, waitForAdsReady } from './init';
import { interstitialAllowed, recordFullscreenShown, setFullScreenAdShowing } from './fullscreen';

let loading = false;
let loaded: { show: () => Promise<void> } | null = null;

function requestOptions() {
  return {
    requestNonPersonalizedAdsOnly: preferNonPersonalizedAds(),
  };
}

async function preload(): Promise<void> {
  if (Platform.OS === 'web' || loading || loaded) return;
  if (!areAdsReady()) {
    const ok = await waitForAdsReady();
    if (!ok) return;
  }
  loading = true;
  try {
    const { InterstitialAd, AdEventType } = await import('react-native-google-mobile-ads');
    const ad = InterstitialAd.createForAdRequest(interstitialUnitId(), requestOptions());
    await new Promise<void>((resolve) => {
      const unsubLoaded = ad.addAdEventListener(AdEventType.LOADED, () => {
        unsubLoaded();
        unsubError();
        loaded = {
          show: async () => {
            await ad.show();
          },
        };
        resolve();
      });
      const unsubError = ad.addAdEventListener(AdEventType.ERROR, () => {
        unsubLoaded();
        unsubError();
        loaded = null;
        resolve();
      });
      ad.load();
    });
  } catch {
    setFullScreenAdShowing(false);
    loaded = null;
  } finally {
    loading = false;
  }
}

/** Preload an interstitial when free-tier ads are allowed. */
export function preloadInterstitial(entitled: boolean): void {
  if (entitled || Platform.OS === 'web') {
    loaded = null;
    return;
  }
  void preload();
}

/**
 * Show an interstitial after a natural break (e.g. saving a mood) when
 * gating allows. No-ops for Pro, first session, or within the frequency cap.
 */
export async function maybeShowInterstitial(entitled: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (!interstitialAllowed()) return false;
  if (!loaded) await preload();
  if (!loaded) return false;
  try {
    const show = loaded.show;
    loaded = null;
    setFullScreenAdShowing(true);
    await show();
    setFullScreenAdShowing(false);
    recordFullscreenShown();
    trackAdEvent('ad_shown_interstitial');
    void preload();
    return true;
  } catch {
    setFullScreenAdShowing(false);
    loaded = null;
    void preload();
    return false;
  }
}

/** Test helper — reset in-memory interstitial state. */
export function __resetInterstitialStateForTests(): void {
  loading = false;
  loaded = null;
}
