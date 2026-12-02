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

/** APNs mode follows the EAS profile so dev builds stay on sandbox. */
export default ({ config }: ConfigContext): ExpoConfig => {
  const mode = oneSignalMode(process.env.EAS_BUILD_PROFILE);
  const ios = config.ios ?? {};
  const infoPlist = { ...(ios.infoPlist ?? {}) };
  const existingModes = Array.isArray(infoPlist.UIBackgroundModes) ? infoPlist.UIBackgroundModes.map(String) : [];
  if (!existingModes.includes('remote-notification')) existingModes.push('remote-notification');
  const plugins = (config.plugins ?? []).filter((plugin) => pluginName(plugin) !== 'onesignal-expo-plugin');
  const extra = (config.extra ?? {}) as { oneSignalAppId?: string };
  return {
    ...config,
    name: config.name ?? 'Alarm Klock',
    slug: config.slug ?? 'alarm-klock',
    ios: {
      ...ios,
      infoPlist: { ...infoPlist, UIBackgroundModes: existingModes },
      entitlements: { ...(ios.entitlements ?? {}), 'aps-environment': mode },
    },
    // onesignal-expo-plugin adds the Notification Service Extension; its App Group
    // (group.com.samay.alarmklock.onesignal) is now provisioned in the Apple account.
    plugins: [...plugins, ['onesignal-expo-plugin', { mode }]],
    extra: {
      ...extra,
      oneSignalAppId: process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || extra.oneSignalAppId || '72df0342-eee9-4149-ae02-e9e1276d9b83',
    },
  };
};
