import { resolveOneSignalAppId } from './onesignalConfig';

type OneSignalModule = {
  OneSignal: { initialize: (appId: string) => void; Debug: { setLogLevel: (level: number) => void } };
  LogLevel: { Warn: number };
};

let started = false;

function readExtraOneSignalAppId(): string | null {
  try {
    // Native module stays unloaded until a real App ID exists.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const constants = require('expo-constants').default as { expoConfig?: { extra?: { oneSignalAppId?: unknown } } };
    const id = constants?.expoConfig?.extra?.oneSignalAppId;
    return typeof id === 'string' ? id : null;
  } catch {
    return null;
  }
}

function nativeInitialize(appId: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { OneSignal, LogLevel } = require('react-native-onesignal') as OneSignalModule;
  if (__DEV__) OneSignal.Debug.setLogLevel(LogLevel.Warn);
  OneSignal.initialize(appId);
}

/** Returns false when the App ID is missing or PENDING. Never throws if the native SDK is absent. */
export function initOneSignal(options?: {
  env?: string | null;
  extra?: string | null;
  initialize?: (appId: string) => void;
}): boolean {
  const appId = resolveOneSignalAppId(
    options && 'env' in options ? options.env : process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID,
    options && 'extra' in options ? options.extra : readExtraOneSignalAppId(),
  );
  if (!appId) return false;
  if (!options?.initialize && started) return true;
  try {
    (options?.initialize ?? nativeInitialize)(appId);
    if (!options?.initialize) started = true;
    return true;
  } catch (err) {
    console.warn('OneSignal did not start', err);
    return false;
  }
}
