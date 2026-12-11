# Alarm Klock pricing

Premium is unlocked by an active StoreKit entitlement for any product below **or** an active 7-day Lifetime app-side trial (start date in Keychain via `expo-secure-store`). The paywall uses **expo-iap** (StoreKit 2 on iOS).

| Plan | App Store product id | List / fallback price | Trial |
|---|---|---|---|
| Weekly | `com.samay.alarmklock.weekly` | $2.99/week | none |
| Monthly | `com.samay.alarmklock.monthly` | $5.99/month | none |
| Yearly | `com.samay.alarmklock.yearly` | $29.99/year | 7-day free (only plan with a trial) |
| Lifetime | `com.samay.alarmklock.lifetime` | $39.99 once | **7-day app-managed trial** (not StoreKit intro), then one-time purchase |

Paywall timing: after onboarding (9 screens), then once per calendar day (first open) or every `PAYWALL_KEY_ACTIONS_BEFORE_PROMPT` (default 5) key actions—whichever comes first, at most once per session. Settings **Go Pro** opens the same paywall (`placement: settings`).

Localized prices come from the store when connected; fallbacks above are shown until then.

Free tier: 2 alarms and free missions. Pro: unlimited alarms and every mission.

Local testing: `storekit/AlarmKlock.storekit` in the Xcode scheme StoreKit Configuration.