# iOS push report: Alarm Klock 1.0.3 (32), branch ios-push/spec-1213

## What changed (on top of PR #14)
- **RevenueCat**: verified fully absent (no `react-native-purchases`, keys or plugins). IAP is StoreKit 2 via `expo-iap` (from PR #14). Only a legacy `$rc_*` identifier alias list remains in `src/pricing.ts` (harmless string matching).
- **Paywall**: post-onboarding gate, daily/usage/settings placements, Restore button already existed. The close control is now a visible **✕** from the first frame. Subscribers (and lifetime-trial users) see no ads.
- **AdMob** (`react-native-google-mobile-ads`), all 5 formats in `src/ads/`: banner (home), native (alarm list footer), interstitial (after saving an alarm), app-open (return to foreground), rewarded (opt-in).
  - Single config file `admob.config.js`; every id is a Google **TEST** id marked `// TEST`.
  - ATT (`expo-tracking-transparency`) + UMP `AdsConsent` run before SDK init / any ad request, and only once the user is in the app (after onboarding) and not Pro.
  - SKAdNetworkItems via plugin config (Google list) in `app.config.ts`.
- **Ad caps** (pure logic in `src/ad-gate.ts`): 1 full-screen ad / 3 min, 3 / session, none during onboarding, paywalls, a ringing/previewed alarm, or within 60 s after a paywall closes; no app-open (and no interstitial) in the first session after install. Rewarded is opt-in only and unlocks **all Pro missions for 24 h** (feature name `pro_missions`). Unit ids and caps overridable from Firebase Remote Config (keys documented in `src/ads/remoteConfig.ts`, e.g. `admob_ios_banner_unit_id`, `admob_fullscreen_min_interval_ms`, `admob_fullscreen_max_per_session`, `admob_post_paywall_quiet_ms`, `admob_reward_unlock_hours`); code defaults otherwise.
- **Firebase**: `@react-native-firebase/app`, `analytics`, and `remote-config` (no config plugin exists for remote-config; none needed). `expo-build-properties` `ios.useFrameworks: "static"`. `GoogleService-Info.plist` is gitignored and wired via `ios.googleServicesFile` in `app.config.ts` when present. Events: `app_open`, `onboarding_complete`, `paywall_view`, `purchase_*`, `trial_start`, ad events (`ad_impression_banner`, `ad_shown_interstitial`, `ad_shown_app_open`, `ad_click_native`, `ad_reward_earned`), `reminders_toggle`.
- **OneSignal**: `react-native-onesignal` + `onesignal-expo-plugin` re-enabled in `app.config.ts` (mode follows the EAS profile).
- **Local notifications**: 3 daily helpful reminders (08:30, 15:00, 21:30; `src/reminders.ts`, `src/reminder-plan.ts`), opt-out Switch ("Daily reminders") in the home screen footer. Alarm notifications are unaffected.
- **Onboarding**: already 9 screens, kept. Pro copy updated to mention Pro removes ads (it previously claimed "No ads").
- **Versions**: app.json `version` 1.0.3, `ios.buildNumber` 32; eas.json `cli.appVersionSource: "local"`, production profile has no `autoIncrement`. Bundle id, owner, `extra.eas.projectId` untouched. No "2026 Krosz Inc" strings exist in the repo to update (LICENSE is Expo's).

## Product IDs (existing in code)
`com.samay.alarmklock.weekly` ($2.99), `.monthly` ($5.99), `.yearly` ($29.99, 7-day StoreKit intro), `.lifetime` ($39.99 non-consumable, optional app-side 7-day trial).

## OneSignal / App Group
- App id: `72df0342-eee9-4149-ae02-e9e1276d9b83` (existing in `app.json` extra and `eas.json`), real, not a placeholder.
- NSE App Group: `group.com.samay.alarmklock.onesignal` (plugin default). It must be provisioned in the Apple developer account / EAS credentials for the app and the extension target.

## AdMob test-ID note
Publisher `pub-1744216572388334`. No real iOS app/units exist, so iOS app id `ca-app-pub-3940256099942544~1458002511` and Google's standard test units are used. **Do not ship to production monetization until real ids replace them** (edit `admob.config.js` or set Remote Config overrides; app id requires a rebuild).

## Verification
- `npm install`: OK. `npx tsc --noEmit`: clean. `npm test`: 43/43 pass (includes new `tests/ad-gate.test.ts`, 9 ad-cap tests). `npx expo lint`: clean.
- `npx expo config --type public`: OK (version 1.0.3, buildNumber 32, useFrameworks static, OneSignal App Group, AdMob plugin present).
- `npx expo-doctor`: 19/20. Failing check is pre-existing dependency patch/minor drift (expo 58.0.26 vs 58.1.3, expo-camera, expo-dev-client, expo-notifications, expo-status-bar, react-native). SDK left as is per brief.
- The sandbox had Node 20; Expo CLI needs >=22.13, so config/lint/doctor ran on a temporary Node 22.

## Remaining gaps
- Not run on device/simulator (no Xcode here); ads, ATT/UMP, OneSignal NSE and Remote Config are untested at runtime.
- Rewarded unlock grants Pro-mission selection for 24 h at edit time; missions saved while unlocked stay on the alarm after expiry (re-locked only in the editor).
- Interstitials fire after saving an alarm only (never after a solved mission, to avoid affecting wake-up flow).
- `docs/POSITIONING.md` still markets "no ads"; update marketing/App Store copy and the App Privacy answers (ads, tracking, ATT) before submission.
- Notification permission is requested at launch (pre-existing), not as a dedicated onboarding primer.
