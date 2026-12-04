import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, bestValuePlanId, buildPlanOffers, isPurchaseCancelled, planDetail, purchaseCta, renewalDisclosure } from '../src/pricing';
import { ONBOARDING_STEPS, PRO_POINTS, visibleFlow } from '../src/flow';
import { oneSignalMode, resolveOneSignalAppId } from '../src/onesignalConfig';
import { initOneSignal } from '../src/onesignal';

test('fallback prices and 7-day trial copy', () => {
  const offers = buildPlanOffers([]);
  assert.deepEqual(offers.map((o) => [o.id, o.priceString, o.trialDays]), [
    ['weekly', '$2.99', 7],
    ['monthly', '$5.99', 7],
    ['yearly', '$29.99', 7],
    ['lifetime', '$39.99', null],
  ]);
  assert.match(offers[0].detail, /7-day free trial for eligible new subscribers, then \$2\.99\/week/);
  assert.match(offers[0].detail, /Renews automatically/);
  assert.match(offers[3].detail, /One-time purchase of \$39\.99/);
  assert.match(offers[3].detail, /no free trial/i);
  assert.equal(bestValuePlanId(offers), 'yearly');
  const disclosure = renewalDisclosure(offers);
  assert.match(disclosure, /Weekly, Monthly, and Yearly include a 7-day free trial/);
  assert.match(disclosure, /cancel at least 24 hours/);
  assert.match(disclosure, /Lifetime is a one-time purchase/);
  assert.equal(purchaseCta(PLANS[0], '$2.99', 7), 'Start 7-day free trial');
  assert.equal(purchaseCta(PLANS[3], '$39.99', null), 'Continue with Lifetime · $39.99');
});

test('live localized prices and store trial length win over fallbacks', () => {
  const offers = buildPlanOffers([
    { identifier: '$rc_weekly', packageType: 'WEEKLY', product: { priceString: '€2,99', price: 2.99, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
    { identifier: 'monthly', packageType: 'MONTHLY', product: { priceString: '€5,99', price: 5.99, introPrice: null } },
    { identifier: '$rc_annual', packageType: 'ANNUAL', product: { priceString: '€29,99', price: 29.99, introPrice: { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 } } },
    { identifier: '$rc_lifetime', packageType: 'LIFETIME', product: { priceString: '€39,99', price: 39.99, introPrice: null } },
  ]);
  assert.equal(offers[0].priceString, '€2,99');
  assert.equal(offers[0].live, true);
  assert.equal(offers[0].trialDays, 7);
  assert.equal(offers[1].trialDays, null);
  assert.match(offers[1].detail, /No free trial/);
  assert.equal(offers[2].trialDays, 7);
  assert.match(offers[2].detail, /€29,99\/year/);
  assert.equal(offers[3].priceString, '€39,99');
  assert.equal(offers[3].trialDays, null);
});

test('custom package identifiers map, and a paid intro is not a free trial', () => {
  const offers = buildPlanOffers([
    { identifier: 'yearly', packageType: 'CUSTOM', product: { priceString: '$29.99', price: 29.99, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
    { identifier: 'weekly', packageType: 'CUSTOM', introEligible: false, product: { priceString: '$2.99', price: 2.99, introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
    { identifier: 'monthly', packageType: 'CUSTOM', product: { priceString: '$5.99', price: 5.99, introPrice: { price: 0.99, periodUnit: 'DAY', periodNumberOfUnits: 7 } } },
  ]);
  assert.equal(offers.find((o) => o.id === 'yearly')?.live, true);
  assert.equal(offers.find((o) => o.id === 'weekly')?.trialDays, null);
  assert.equal(offers.find((o) => o.id === 'monthly')?.trialDays, null);
  assert.equal(offers.find((o) => o.id === 'lifetime')?.live, false);
  assert.equal(offers.find((o) => o.id === 'lifetime')?.priceString, '$39.99');
});

test('best value stays quiet when live and fallback currencies are mixed', () => {
  const offers = buildPlanOffers([
    { identifier: '$rc_weekly', packageType: 'WEEKLY', product: { priceString: '€1.99', price: 1.99, introPrice: null } },
  ]);
  assert.equal(bestValuePlanId(offers), null);
  assert.equal(planDetail(PLANS[2], '$29.99', 7), '7-day free trial for eligible new subscribers, then $29.99/year. Renews automatically until you cancel.');
});

test('cancelled purchases are not errors', () => {
  assert.equal(isPurchaseCancelled({ userCancelled: true }), true);
  assert.equal(isPurchaseCancelled({ code: '1' }), true);
  assert.equal(isPurchaseCancelled({ code: 'PURCHASE_CANCELLED_ERROR' }), true);
  assert.equal(isPurchaseCancelled({ userCancelled: false, code: '2' }), false);
  assert.equal(isPurchaseCancelled('nope'), false);
});

test('post-onboarding paywall is for non-Pro users only', () => {
  assert.equal(visibleFlow('onboarding', false), 'onboarding');
  assert.equal(visibleFlow('onboarding', true), 'onboarding');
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

test('main paywall sells subscriptions only; lifetime lives in Settings for subscribers', async () => {
  const { offersForVariant, isLifetimeEntitlement, canOfferLifetimeUpgrade } = await import('../src/pricing');
  const offers = buildPlanOffers([]);
  assert.deepEqual(offersForVariant(offers, 'main').map((o) => o.id), ['weekly', 'monthly', 'yearly']);
  assert.deepEqual(offersForVariant(offers, 'lifetime').map((o) => o.id), ['lifetime']);
  assert.doesNotMatch(renewalDisclosure(offersForVariant(offers, 'main')), /Lifetime/);
  assert.equal(isLifetimeEntitlement({ productIdentifier: 'com.samay.alarmklock.lifetime', expirationDate: null }), true);
  assert.equal(isLifetimeEntitlement({ productIdentifier: 'com.samay.alarmklock.yearly', expirationDate: '2027-01-01' }), false);
  assert.equal(canOfferLifetimeUpgrade(true, false), true);
  assert.equal(canOfferLifetimeUpgrade(false, false), false);
  assert.equal(canOfferLifetimeUpgrade(true, true), false);
});

test('onboarding answers build the first alarm with a free mission', async () => {
  const { alarmFromAnswers, MISSION_OPTIONS, STRUGGLE_OPTIONS } = await import('../src/flow');
  const { canUseMission } = await import('../src/logic');
  const a = alarmFromAnswers({ struggle: 'sleepThrough', hour: 6, minute: 30, days: 'weekends', mission: 'memory' }, 'x');
  assert.deepEqual([a.hour, a.minute, a.days, a.missions, a.gentle, a.enabled], [6, 30, [1, 7], ['memory'], false, true]);
  assert.equal(alarmFromAnswers({ struggle: 'snooze', hour: 7, minute: 0, days: 'weekdays', mission: 'math' }).gentle, true);
  for (const m of MISSION_OPTIONS) assert.equal(canUseMission(m.id, false), true);
  const banned = /\bAI\b|artificial intelligence|medical|diagnos|clinically|treatment|therapy/i;
  assert.equal(banned.test(STRUGGLE_OPTIONS.map((o) => o.label + o.tip).join(' ')), false);
});
