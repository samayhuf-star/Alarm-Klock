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

test('Android is 100% free with ads: no paywall, Go Pro, Remove ads or Restore UI on Android; iOS keeps its paywall', () => {
  assert.ok(ads.includes('ANDROID_FREE_WITH_ADS || isPro'));
  assert.ok(app.includes('if (ANDROID_FREE_WITH_ADS) setProKnown(true); else initPurchases('), 'purchases not initialised on Android');
  assert.ok(app.includes("{!ANDROID_FREE_WITH_ADS && <Pressable onPress={() => (pro ? openCustomerCenter()"), 'Go Pro / Remove ads hidden on Android');
  assert.ok(app.includes('{!ANDROID_FREE_WITH_ADS && <Pressable onPress={onRestore}'), 'Restore hidden on Android');
  assert.ok(app.includes("if (flow === 'paywall' && !ANDROID_FREE_WITH_ADS)"));
  assert.ok(app.includes('{manualPaywall && !ANDROID_FREE_WITH_ADS ?'));
  assert.equal(app.includes("'Remove ads'"), false);
  assert.ok(app.includes("<Paywall onClose={enterApp}"), 'iOS intro paywall kept');
});

test('AdMob plugin is skipped for iOS builds', () => {
  assert.ok(cfg.includes("EAS_BUILD_PLATFORM !== 'ios'"));
});
