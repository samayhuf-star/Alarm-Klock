# Alarm Klock pricing

Premium is unlocked by any active StoreKit / Play Billing entitlement for one of the product IDs below.

The paywall loads products by **App Store / Play product ID** and shows localized prices from the store. If products fail to load, the paywall shows an error state with Retry (no blank screen). Weekly, Monthly, and Yearly use the subscription’s introductory offer (7-day free trial in App Store Connect). Lifetime is a non-consumable one-time purchase with no trial.

| Plan | App Store / Play product id | Samay target price | Trial |
|---|---|---|---|
| Weekly | `com.samay.alarmklock.weekly` | (see App Store Connect) | 7-day free |
| Monthly | `com.samay.alarmklock.monthly` | $5.99/month | 7-day free |
| Yearly | `com.samay.alarmklock.yearly` | $29.99/year | 7-day free |
| Lifetime | `com.samay.alarmklock.lifetime` | $29.99 once | none |

Free tier: 2 alarms and the free missions. Pro (any plan): unlimited alarms and every mission.

Local StoreKit testing: use `storekit/AlarmKlock.storekit` in the Xcode scheme (StoreKit Configuration).