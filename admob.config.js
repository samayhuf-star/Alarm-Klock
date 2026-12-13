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

  iosBannerUnitId: 'ca-app-pub-3940256099942544/2934735716', // TEST
  iosInterstitialUnitId: 'ca-app-pub-3940256099942544/4411468910', // TEST
  iosRewardedUnitId: 'ca-app-pub-3940256099942544/1712485313', // TEST
  iosNativeUnitId: 'ca-app-pub-3940256099942544/3986624511', // TEST
  iosAppOpenUnitId: 'ca-app-pub-3940256099942544/5575463023', // TEST

  androidBannerUnitId: 'ca-app-pub-3940256099942544/6300978111', // TEST
  androidInterstitialUnitId: 'ca-app-pub-3940256099942544/1033173712', // TEST
  androidRewardedUnitId: 'ca-app-pub-3940256099942544/5224354917', // TEST
  androidNativeUnitId: 'ca-app-pub-3940256099942544/2247696110', // TEST
  androidAppOpenUnitId: 'ca-app-pub-3940256099942544/9257395921', // TEST
};

module.exports = ADMOB;
