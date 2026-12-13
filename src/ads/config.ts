import { adUnitId } from './remoteConfig';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ADMOB = require('../../admob.config.js') as { publisherId: string; iosAppId: string };

export const ADMOB_PUBLISHER_ID = ADMOB.publisherId;
export const ADMOB_IOS_APP_ID = ADMOB.iosAppId;
export const bannerUnitId = () => adUnitId('banner');
export const interstitialUnitId = () => adUnitId('interstitial');
export const rewardedUnitId = () => adUnitId('rewarded');
export const nativeUnitId = () => adUnitId('native');
export const appOpenUnitId = () => adUnitId('app_open');
