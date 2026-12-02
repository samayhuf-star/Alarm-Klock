# Alarm Klock pricing

RevenueCat entitlement: `premium` on every product. Offering: `default`.

The paywall reads the current offering and matches packages by RevenueCat package type, then by package identifier. Display prices come from the store. Until an offering is available, the paywall shows the fallback prices below. Weekly, Monthly, and Yearly include a 7-day free trial. Lifetime is a one-time purchase with no trial.

| Plan | Package type | Package identifiers | Suggested product id | Fallback price | Trial |
|---|---|---|---|---|---|
| Weekly | `WEEKLY` | `weekly`, `$rc_weekly` | `com.samay.alarmklock.weekly` | $2.99/week | 7-day free |
| Monthly | `MONTHLY` | `monthly`, `$rc_monthly` | `com.samay.alarmklock.monthly` | $5.99/month | 7-day free |
| Yearly | `ANNUAL` | `yearly`, `annual`, `$rc_annual` | `com.samay.alarmklock.yearly` | $29.99/year | 7-day free |
| Lifetime | `LIFETIME` | `lifetime`, `$rc_lifetime` | `com.samay.alarmklock.lifetime` | $39.99 once | none |

Free tier: 2 alarms and the free missions. Pro (any of the four plans): unlimited alarms and every mission.

Create the products in App Store Connect and Play Console, attach each one to entitlement `premium`, and put all four packages on the `default` offering. The in-app paywall is the purchase screen, so a RevenueCat hosted paywall is not required.
