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

const googleServicesIosPath = path.join(__dirname, 'GoogleService-Info.plist');
const firebaseEnabled = fs.existsSync(googleServicesIosPath);

/** APNs mode follows the EAS profile so dev builds stay on sandbox. */
export default ({ config }: ConfigContext): ExpoConfig => {
  const mode = oneSignalMode(process.env.EAS_BUILD_PROFILE);
  const ios = config.ios ?? {};
  const infoPlist = { ...(ios.infoPlist ?? {}) };
  const existingModes = Array.isArray(infoPlist.UIBackgroundModes) ? infoPlist.UIBackgroundModes.map(String) : [];
  if (!existingModes.includes('remote-notification')) existingModes.push('remote-notification');
  const plugins = (config.plugins ?? []).filter((plugin) => pluginName(plugin) !== 'onesignal-expo-plugin');
  plugins.push('expo-iap', 'expo-secure-store');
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
    // onesignal-expo-plugin is off for now: its Notification Service Extension needs an
    // App Group that is not provisioned yet. react-native-onesignal still handles push.
    plugins,
    extra: {
      ...extra,
      firebaseEnabled,
      oneSignalAppId: process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || extra.oneSignalAppId || '72df0342-eee9-4149-ae02-e9e1276d9b83',
    },
  };
};