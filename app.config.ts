import type { ConfigContext, ExpoConfig } from 'expo/config';

type Plugin = NonNullable<ExpoConfig['plugins']>[number];

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~1429346631';
const ANDROID_VERSION_CODE = 9;
const ANDROID_VERSION_NAME = '1.1.0';

/** Keep in sync with oneSignalMode in src/onesignalConfig.ts. */
function oneSignalMode(profile: string | undefined): 'development' | 'production' {
  if (!profile || profile === 'development') return 'development';
  return 'production';
}

function pluginName(plugin: Plugin): string {
  return Array.isArray(plugin) ? String(plugin[0]) : String(plugin);
}

/** APNs mode follows the EAS profile so dev builds stay on sandbox. */
export default ({ config }: ConfigContext): ExpoConfig => {
  const mode = oneSignalMode(process.env.EAS_BUILD_PROFILE);
  const ios = config.ios ?? {};
  const infoPlist = { ...(ios.infoPlist ?? {}) };
  const existingModes = Array.isArray(infoPlist.UIBackgroundModes) ? infoPlist.UIBackgroundModes.map(String) : [];
  if (!existingModes.includes('remote-notification')) existingModes.push('remote-notification');
  const plugins = (config.plugins ?? []).filter((plugin) => pluginName(plugin) !== 'onesignal-expo-plugin');
  const extra = (config.extra ?? {}) as { oneSignalAppId?: string };
  const androidAds = process.env.EAS_BUILD_PLATFORM !== 'ios';
  return {
    ...config,
    // Android is free with ads. The AdMob plugin and versionCode only apply to non-iOS builds; iOS config is unchanged.
    android: androidAds ? { ...(config.android ?? {}), versionCode: ANDROID_VERSION_CODE, googleServicesFile: './google-services.json', icon: './assets/android-icon.png' } : config.android,
    ...(androidAds ? { version: ANDROID_VERSION_NAME } : {}),
    name: config.name ?? 'Alarm Klock',
    slug: config.slug ?? 'alarm-klock',
    ios: {
      ...ios,
      infoPlist: { ...infoPlist, UIBackgroundModes: existingModes },
      entitlements: { ...(ios.entitlements ?? {}), 'aps-environment': mode },
    },
    // onesignal-expo-plugin is off for now: its Notification Service Extension needs an
    // App Group that is not provisioned yet. react-native-onesignal still handles push.
    plugins: androidAds ? [...plugins, ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }] as Plugin] : plugins,
    extra: {
      ...extra,
      oneSignalAppId: process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || extra.oneSignalAppId || '72df0342-eee9-4149-ae02-e9e1276d9b83',
    },
  };
};
