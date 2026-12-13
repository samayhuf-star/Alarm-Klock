import fs from 'fs';
import path from 'path';
import type { ConfigContext, ExpoConfig } from 'expo/config';

type Plugin = NonNullable<ExpoConfig['plugins']>[number];

/** Keep in sync with oneSignalMode in src/onesignalConfig.ts. */
function oneSignalMode(profile: string | undefined): 'development' | 'production' {
  if (!profile || profile === 'development') return 'development';
  return 'production';
}

function pluginName(plugin: Plugin): string {
  return Array.isArray(plugin) ? String(plugin[0]) : String(plugin);
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ADMOB = require('./admob.config.js') as { iosAppId: string; androidAppId: string };

const ATT_USAGE =
  'Alarm Klock uses this identifier to show you more relevant ads. You can decline and still use every feature; ads may be less personalized.';

/** Google's SKAdNetwork identifiers for AdMob (https://developers.google.com/admob/ios/choose-networks). */
const SK_AD_NETWORK_ITEMS = [
  'cstr6suwn9', '4fzdc2evr5', '2fnua5tdw4', 'ydx93a7ass', 'p78axxw29g', 'v72qych5uu', 'ludvb6z3bs', 'cp8zw746q7',
  '3sh42y64q3', 'c6k4g5qg8m', 's39g8k73mm', '3qy4746246', 'f38h382jlk', 'hs6bdukanm', 'mlmmfzh3r3', 'v4nxqhlyqp',
  'wzmmz9fp6w', 'su67r6k2v3', 'yclnxrl5pm', 't38b2kh725', '7ug5zh24hu', 'gta9lk7p23', 'vutu7akeur', 'y5ghdn5j9k',
  'v9wttpbfk9', 'n38lu8286q', '47vhws6wlr', 'kbd757ywx3', '9t245vhmpl', 'a2p9lx4jpn', '22mmun2rn5', '44jx6755aq',
  'k674qkevps', '4468km3ulz', '2u9pt9hc89', '8s468mfl3y', 'klf5c3l5u5', 'ppxm28t8ap', 'kbmxgpxpgc', 'uw77j35x4d',
  '578prtvx9j', '4dzt52r2t5', 'tl55sbb4fm', 'c3frkrj4fj', 'e5fvkxwrpn', '8c4e2ghe7u', '3rd42ekr43', '97r2b46745',
  '3qcr597p9d', 'wg4vff78zm',
].map((id) => `${id}.skadnetwork`);

const googleServicesIosPath = path.join(__dirname, 'GoogleService-Info.plist');
const firebaseEnabled = fs.existsSync(googleServicesIosPath);

/** APNs mode follows the EAS profile so dev builds stay on sandbox. */
export default ({ config }: ConfigContext): ExpoConfig => {
  const mode = oneSignalMode(process.env.EAS_BUILD_PROFILE);
  const ios = config.ios ?? {};
  const infoPlist = { ...(ios.infoPlist ?? {}) };
  const existingModes = Array.isArray(infoPlist.UIBackgroundModes) ? infoPlist.UIBackgroundModes.map(String) : [];
  if (!existingModes.includes('remote-notification')) existingModes.push('remote-notification');
  const managed = new Set([
    'onesignal-expo-plugin', 'expo-iap', 'expo-secure-store', 'expo-build-properties', 'expo-tracking-transparency',
    'react-native-google-mobile-ads', '@react-native-firebase/app', '@react-native-firebase/analytics', '@react-native-firebase/remote-config',
  ]);
  const plugins: Plugin[] = (config.plugins ?? []).filter((plugin) => !managed.has(pluginName(plugin)));
  plugins.push('expo-iap', 'expo-secure-store');
  // OneSignal push + Notification Service Extension. NSE App Group: group.com.samay.alarmklock.onesignal
  // (plugin default "group.<bundleId>.onesignal"); EAS provisions it automatically on first build.
  plugins.push(['onesignal-expo-plugin', { mode }]);
  // RNFirebase on iOS requires static frameworks.
  plugins.push(['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }]);
  plugins.push(['expo-tracking-transparency', { userTrackingPermission: ATT_USAGE }]);
  plugins.push([
    'react-native-google-mobile-ads',
    {
      iosAppId: ADMOB.iosAppId, // TEST id, see admob.config.js
      androidAppId: ADMOB.androidAppId, // TEST id
      delayAppMeasurementInit: true,
      userTrackingUsageDescription: ATT_USAGE,
      skAdNetworkItems: SK_AD_NETWORK_ITEMS,
    },
  ]);
  if (firebaseEnabled) {
    plugins.push('@react-native-firebase/app', '@react-native-firebase/analytics');
  }
  const extra = (config.extra ?? {}) as { oneSignalAppId?: string; firebaseEnabled?: boolean };
  return {
    ...config,
    name: config.name ?? 'Alarm Klock',
    slug: config.slug ?? 'alarm-klock',
    ios: {
      ...ios,
      ...(firebaseEnabled ? { googleServicesFile: './GoogleService-Info.plist' } : {}),
      infoPlist: { ...infoPlist, UIBackgroundModes: existingModes },
      entitlements: { ...(ios.entitlements ?? {}), 'aps-environment': mode },
    },
    plugins,
    extra: {
      ...extra,
      firebaseEnabled,
      oneSignalAppId: process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || extra.oneSignalAppId || '72df0342-eee9-4149-ae02-e9e1276d9b83',
    },
  };
};