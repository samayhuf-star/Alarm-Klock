# Alarm Klock pricing

Premium is unlocked by any active StoreKit entitlement for one of the product IDs below. The paywall uses **expo-iap** (StoreKit 2 on iOS).

| Plan | App Store product id | List / fallback price | Trial |
|---|---|---|---|
| Weekly | `com.samay.alarmklock.weekly` | $2.99/week | none |
| Monthly | `com.samay.alarmklock.monthly` | $5.99/month | none |
| Yearly | `com.samay.alarmklock.yearly` | $29.99/year | 7-day free (only plan with a trial) |
| Lifetime | `com.samay.alarmklock.lifetime` | $39.99 once | none (non-consumable) |

Localized prices come from the store when connected; fallbacks above are shown until then.

Free tier: 2 alarms and free missions. Pro: unlimited alarms and every mission.

Local testing: `storekit/AlarmKlock.storekit` in the Xcode scheme StoreKit Configuration.