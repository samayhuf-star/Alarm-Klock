import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, applyLifetimeAppTrialOffer, bestValuePlanId, buildPlanOffers, isPurchaseCancelled, planDetail, purchaseCta, renewalDisclosure } from '../src/pricing';
import { ONBOARDING_STEPS, PAYWALL_KEY_ACTIONS_BEFORE_PROMPT, PRO_POINTS, visibleFlow } from '../src/flow';
import { paywallPlacementParams } from '../src/paywall-analytics';
import { oneSignalMode, resolveOneSignalAppId } from '../src/onesignalConfig';
import { initOneSignal } from '../src/onesignal';

test('four plans with fallback prices; only yearly has 7-day trial', () => {
  const offers = buildPlanOffers([]);
  assert.deepEqual(offers.map((o) => [o.id, o.priceString, o.trialDays]), [
    ['weekly', '$2.99', null],
    ['monthly', '$5.99', null],
    ['yearly', '$29.99', 7],
    ['lifetime', '$39.99', null],
  ]);
  assert.match(offers[0].detail, /No free trial/);
  assert.match(offers[2].detail, /7-day free trial for eligible new subscribers, then \$29\.99\/year/);
  assert.match(offers[3].detail, /One-time purchase of \$39\.99/);
  assert.equal(bestValuePlanId(offers), 'yearly');
  const disclosure = renewalDisclosure(offers);
  assert.match(disclosure, /Yearly include/);
  assert.match(disclosure, /free trial/i);
  assert.match(disclosure, /Lifetime is a one-time purchase/);
  assert.equal(purchaseCta(PLANS[0], '$2.99', null), 'Subscribe · $2.99/week');
  assert.equal(purchaseCta(PLANS[2], '$29.99', 7), 'Start 7-day free trial');
});

test('live localized prices; yearly trial from store only', () => {
  const offers = buildPlanOffers([
    { identifier: 'com.samay.alarmklock.weekly2', packageType: 'WEEKLY', product: { priceString: '€2,99', price: 2.99, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
    { identifier: 'com.samay.alarmklock.monthly', packageType: 'MONTHLY', product: { priceString: '€5,99', price: 5.99, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
    { identifier: 'com.samay.alarmklock.yearly', packageType: 'ANNUAL', product: { priceString: '€29,99', price: 29.99, introPrice: { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 } } },
    { identifier: 'com.samay.alarmklock.lifetime', packageType: 'LIFETIME', product: { priceString: '€39,99', price: 39.99, introPrice: null } },
  ]);
  assert.equal(offers[0].trialDays, null);
  assert.equal(offers[1].trialDays, null);
  assert.equal(offers[2].trialDays, 7);
  assert.equal(offers[0].priceString, '€2,99');
});

test('store intro on weekly does not enable trial when plan has none', () => {
  const offers = buildPlanOffers([
    { identifier: 'com.samay.alarmklock.weekly2', packageType: 'WEEKLY', product: { priceString: '$2.99', price: 2.99, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
    { identifier: 'com.samay.alarmklock.yearly', packageType: 'ANNUAL', product: { priceString: '$29.99', price: 29.99, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
  ]);
  assert.equal(offers.find((o) => o.id === 'weekly')?.trialDays, null);
  assert.equal(offers.find((o) => o.id === 'yearly')?.trialDays, 7);
});

test('onboarding has 8–10 tailored screens', () => {
  assert.ok(ONBOARDING_STEPS.length >= 8);
  assert.ok(ONBOARDING_STEPS.length <= 10);
});

test('paywall analytics placements', () => {
  assert.deepEqual(paywallPlacementParams({ context: 'post_onboarding' }), { placement: 'post_onboarding' });
  assert.deepEqual(paywallPlacementParams({ context: 'daily' }), { placement: 'daily' });
  assert.deepEqual(paywallPlacementParams({ context: 'usage' }), { placement: 'usage' });
  assert.deepEqual(paywallPlacementParams({ context: 'settings' }), { placement: 'settings' });
});

test('lifetime app-side trial copy', () => {
  const lifetime = buildPlanOffers([]).find((o) => o.id === 'lifetime')!;
  const trial = applyLifetimeAppTrialOffer(lifetime, true, 7);
  assert.equal(trial.trialDays, 7);
  assert.match(trial.detail, /7 days free, then \$39\.99 one-time/);
  assert.equal(purchaseCta({ recurring: false, cadence: 'once', title: 'Lifetime' }, '$39.99', 7), 'Start 7-day free trial');
});

test('automatic paywall usage threshold constant', () => {
  assert.equal(PAYWALL_KEY_ACTIONS_BEFORE_PROMPT, 5);
});

test('cancelled purchases are not errors', () => {
  assert.equal(isPurchaseCancelled({ userCancelled: true }), true);
  assert.equal(isPurchaseCancelled({ code: '1' }), true);
  assert.equal(isPurchaseCancelled({ code: 'PURCHASE_CANCELLED_ERROR' }), true);
  assert.equal(isPurchaseCancelled({ userCancelled: false, code: '2' }), false);
  assert.equal(isPurchaseCancelled('nope'), false);
});

test('Pro users skip onboarding and post-onboarding paywall', () => {
  assert.equal(visibleFlow('onboarding', false), 'onboarding');
  assert.equal(visibleFlow('onboarding', true), 'app');
  assert.equal(visibleFlow('paywall', false), 'paywall');
  assert.equal(visibleFlow('paywall', true), 'app');
  assert.equal(visibleFlow('app', false), 'app');
});

test('copy makes no AI or medical claims', () => {
  const banned = /\bAI\b|artificial intelligence|medical|physician|diagnos|clinically|treatment|therapy/i;
  const text = [
    ...ONBOARDING_STEPS.flatMap((s) => [s.title, s.body]),
    ...PRO_POINTS,
    ...buildPlanOffers([]).map((o) => o.detail),
    renewalDisclosure(buildPlanOffers([])),
  ].join('\n');
  assert.equal(banned.test(text), false);
});

test('OneSignal App ID no-ops when missing or PENDING', () => {
  assert.equal(resolveOneSignalAppId(undefined, undefined), null);
  assert.equal(resolveOneSignalAppId('', 'PENDING'), null);
  assert.equal(resolveOneSignalAppId('pending', 'PENDING'), null);
  assert.equal(resolveOneSignalAppId(' PENDING ', null), null);
  assert.equal(resolveOneSignalAppId('PENDING', 'abc-123'), 'abc-123');
  assert.equal(resolveOneSignalAppId(' abc ', 'PENDING'), 'abc');
  assert.equal(oneSignalMode(undefined), 'development');
  assert.equal(oneSignalMode('development'), 'development');
  assert.equal(oneSignalMode('preview'), 'production');
  assert.equal(oneSignalMode('production'), 'production');
  const seen: string[] = [];
  assert.equal(initOneSignal({ env: 'PENDING', extra: '', initialize: (id) => seen.push(id) }), false);
  assert.equal(initOneSignal({ env: '', extra: null, initialize: (id) => seen.push(id) }), false);
  assert.equal(initOneSignal({ env: 'app-id', extra: 'PENDING', initialize: (id) => seen.push(id) }), true);
  assert.deepEqual(seen, ['app-id']);
});