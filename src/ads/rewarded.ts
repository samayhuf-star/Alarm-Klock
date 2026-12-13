
import { Platform } from 'react-native';
import { canOfferRewarded } from '../ad-gate';
import { trackAdEvent } from '../analytics';
import { rewardedUnitId } from './config';
import { getAdContext, setFullScreenAdShowing } from './fullscreen';
import { areAdsReady, preferNonPersonalizedAds, waitForAdsReady } from './init';

export type RewardResult = 'earned' | 'dismissed' | 'unavailable';

/** Whether the "watch an ad" offer may be shown (free users, not onboarding/paywall). */
export function rewardedOfferAvailable(entitled: boolean): boolean {
  if (Platform.OS === 'web') return false;
  const c = getAdContext();
  return canOfferRewarded({ entitled, onboarding: c.onboarding, paywallVisible: c.paywallVisible, alarmActive: c.alarmActive });
}

/**
 * Opt-in rewarded ad. Resolves 'earned' only if the user watched to the reward.
 * Not counted against the full-screen cap because the user chose to watch it.
 */
export async function showRewardedAd(entitled: boolean): Promise<RewardResult> {
  if (!rewardedOfferAvailable(entitled)) return 'unavailable';
  if (!areAdsReady()) {
    const ok = await waitForAdsReady();
    if (!ok) return 'unavailable';
  }
  try {
    const { RewardedAd, RewardedAdEventType, AdEventType } = await import('react-native-google-mobile-ads');
    const a = RewardedAd.createForAdRequest(rewardedUnitId(), {
      requestNonPersonalizedAdsOnly: preferNonPersonalizedAds(),
    });
    return await new Promise<RewardResult>((resolve) => {
      let earned = false;
      let done = false;
      const finish = (r: RewardResult) => {
        if (done) return;
        done = true;
        setFullScreenAdShowing(false);
        offL(); offE(); offR(); offC();
        resolve(r);
      };
      const offL = a.addAdEventListener(RewardedAdEventType.LOADED, () => {
        setFullScreenAdShowing(true);
        a.show().catch(() => finish('unavailable'));
      });
      const offR = a.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      });
      const offC = a.addAdEventListener(AdEventType.CLOSED, () => {
        if (earned) trackAdEvent('ad_reward_earned');
        finish(earned ? 'earned' : 'dismissed');
      });
      const offE = a.addAdEventListener(AdEventType.ERROR, () => finish('unavailable'));
      a.load();
    });
  } catch {
    setFullScreenAdShowing(false);
    return 'unavailable';
  }
}
