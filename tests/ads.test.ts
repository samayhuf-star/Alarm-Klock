import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ads = readFileSync(new URL('../src/ads.tsx', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../app.config.ts', import.meta.url), 'utf8');
const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const purchases = readFileSync(new URL('../src/purchases.ts', import.meta.url), 'utf8');

test('Android AdMob IDs are real units under the Krosz publisher (no Google test IDs in source)', () => {
  for (const id of ['~1429346631', '/5778433992', '/1839188989', '/9201180391', '/7626702280', '/7888098725']) assert.ok(ads.includes(id), id);
  assert.ok(ads.includes('ca-app-pub-1744216572388334'));
  assert.equal(ads.includes('3940256099942544'), false);
  assert.ok(cfg.includes('ca-app-pub-1744216572388334~1429346631'));
  assert.equal(cfg.includes('3940256099942544'), false);
});

test('Android is free with ads, Pro (RevenueCat) stays and stops all ads; iOS keeps its paywall', () => {
  assert.ok(ads.includes('export const shouldHideAds = (isPro: boolean): boolean => isPro;'));
  assert.ok(ads.includes('ANDROID_FREE_WITH_ADS || isPro'));
  assert.ok(app.includes('setAdsHidden(shouldHideAds(pro))'));
  assert.ok(app.includes('initPurchases('), 'purchases still initialised on Android');
  assert.ok(purchases.includes("Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_RC_IOS_KEY : process.env.EXPO_PUBLIC_RC_ANDROID_KEY"));
});

test('AdMob plugin is skipped for iOS builds', () => {
  assert.ok(cfg.includes("EAS_BUILD_PLATFORM !== 'ios'"));
});
