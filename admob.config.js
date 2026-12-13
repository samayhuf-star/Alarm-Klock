/**
 * Single source of truth for AdMob IDs. Publisher: pub-1744216572388334
 *
 * NO real iOS app / ad units exist yet for Alarm Klock, so everything below is a
 * Google TEST id (https://developers.google.com/admob/ios/test-ads). Replace with real
 * ids once created in AdMob (or override unit ids via Firebase Remote Config, see
 * src/ads/remoteConfig.ts). Android ids are test ids too (Android is not shipping).
 */
const ADMOB = {
  publisherId: 'pub-1744216572388334',

  iosAppId: 'ca-app-pub-3940256099942544~1458002511', // TEST
  androidAppId: 'ca-app-pub-3940256099942544~3347511713', // TEST

  iosBannerUnitId: '', // TEST
  iosInterstitialUnitId: '', // TEST
  iosRewardedUnitId: '', // TEST
  iosNativeUnitId: '', // TEST
  iosAppOpenUnitId: '', // TEST

  androidBannerUnitId: '', // TEST
  androidInterstitialUnitId: '', // TEST
  androidRewardedUnitId: '', // TEST
  androidNativeUnitId: '', // TEST
  androidAppOpenUnitId: '', // TEST
};

module.exports = ADMOB;
