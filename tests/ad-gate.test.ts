import { test } from 'node:test'; import assert from 'node:assert/strict';
import { canShowAppOpen, canShowFullscreenAd, canShowInterstitial, canOfferRewarded, shouldShowBanner, isRewardUnlockActive, DEFAULT_AD_CAPS } from '../src/ad-gate';

const NOW = 1_000_000_000;
const ok = { entitled: false, onboarding: false, paywallVisible: false, alarmActive: false, lastPaywallClosedAt: null, lastFullscreenAt: null, shownThisSession: 0, now: NOW };

test('free user outside onboarding may see a full-screen ad', () => assert.equal(canShowFullscreenAd(ok), true));
test('subscribers never see ads', () => {
  assert.equal(canShowFullscreenAd({ ...ok, entitled: true }), false);
  assert.equal(canShowInterstitial({ ...ok, entitled: true, isFirstSession: false }), false);
  assert.equal(canShowAppOpen({ ...ok, entitled: true, isFirstLaunch: false }), false);
  assert.equal(canOfferRewarded({ entitled: true, onboarding: false, paywallVisible: false }), false);
  assert.equal(shouldShowBanner({ entitled: true, onboarding: false }), false);
});
test('max 1 full-screen ad per 3 minutes', () => {
  assert.equal(canShowFullscreenAd({ ...ok, lastFullscreenAt: NOW - 179_000 }), false);
  assert.equal(canShowFullscreenAd({ ...ok, lastFullscreenAt: NOW - 180_000 }), true);
});
test('max 3 per session', () => {
  assert.equal(canShowFullscreenAd({ ...ok, shownThisSession: 2, lastFullscreenAt: NOW - 999_999 }), true);
  assert.equal(canShowFullscreenAd({ ...ok, shownThisSession: 3, lastFullscreenAt: NOW - 999_999 }), false);
});
test('none during onboarding, a visible paywall, or a ringing alarm', () => {
  assert.equal(canShowFullscreenAd({ ...ok, onboarding: true }), false);
  assert.equal(canShowFullscreenAd({ ...ok, paywallVisible: true }), false);
  assert.equal(canShowFullscreenAd({ ...ok, alarmActive: true }), false);
  assert.equal(shouldShowBanner({ entitled: false, onboarding: true }), false);
});
test('none within 60s after a paywall closes', () => {
  assert.equal(canShowFullscreenAd({ ...ok, lastPaywallClosedAt: NOW - 59_000 }), false);
  assert.equal(canShowFullscreenAd({ ...ok, lastPaywallClosedAt: NOW - 60_000 }), true);
});
test('no app-open ad on first launch; interstitial also skipped in first session', () => {
  assert.equal(canShowAppOpen({ ...ok, isFirstLaunch: true }), false);
  assert.equal(canShowAppOpen({ ...ok, isFirstLaunch: false }), true);
  assert.equal(canShowInterstitial({ ...ok, isFirstSession: true }), false);
});
test('remote-config caps override defaults', () => {
  assert.equal(canShowFullscreenAd({ ...ok, shownThisSession: 3, caps: { fullscreenMaxPerSession: 5 } }), true);
  assert.equal(canShowFullscreenAd({ ...ok, lastFullscreenAt: NOW - 60_000, caps: { fullscreenMinIntervalMs: 30_000 } }), true);
});
test('rewarded unlock lasts 24h', () => {
  assert.equal(DEFAULT_AD_CAPS.rewardUnlockMs, 86_400_000);
  assert.equal(isRewardUnlockActive(NOW + 1, NOW), true);
  assert.equal(isRewardUnlockActive(NOW, NOW), false);
  assert.equal(isRewardUnlockActive(null, NOW), false);
});
