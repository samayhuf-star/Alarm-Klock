import { Platform } from 'react-native';
import { DEFAULT_AD_CAPS, type AdCaps } from '../ad-gate';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ADMOB = require('../../admob.config.js') as Record<string, string>;

/**
 * Ad unit ids and caps, overridable via Firebase Remote Config; code defaults
 * (admob.config.js TEST ids + DEFAULT_AD_CAPS) apply when RC is unavailable/invalid.
 * Keys: admob_<ios|android>_<banner|interstitial|rewarded|native|app_open>_unit_id,
 *   admob_fullscreen_min_interval_ms, admob_fullscreen_max_per_session,
 *   admob_post_paywall_quiet_ms, admob_reward_unlock_hours
 */
export type AdFormat = 'banner' | 'interstitial' | 'rewarded' | 'native' | 'app_open';
const FORMATS: AdFormat[] = ['banner', 'interstitial', 'rewarded', 'native', 'app_open'];
const PLATFORMS = ['ios', 'android'] as const;
const UNIT_RE = /^ca-app-pub-\d{16}\/\d{10}$/;
const CAP_KEYS = {
  fullscreenMinIntervalMs: 'admob_fullscreen_min_interval_ms',
  fullscreenMaxPerSession: 'admob_fullscreen_max_per_session',
  postPaywallQuietMs: 'admob_post_paywall_quiet_ms',
  rewardUnlockHours: 'admob_reward_unlock_hours',
} as const;

export const unitKey = (p: 'ios' | 'android', f: AdFormat) => `admob_${p}_${f}_unit_id`;
const platform = (): 'ios' | 'android' => (Platform.OS === 'android' ? 'android' : 'ios');

function defaultUnit(p: 'ios' | 'android', f: AdFormat): string {
  const name = f === 'app_open' ? 'AppOpen' : f[0].toUpperCase() + f.slice(1);
  return ADMOB[`${p}${name}UnitId`] ?? '';
}

function defaults(): Record<string, string | number> {
  const d: Record<string, string | number> = {};
  for (const p of PLATFORMS) for (const f of FORMATS) d[unitKey(p, f)] = defaultUnit(p, f);
  d[CAP_KEYS.fullscreenMinIntervalMs] = DEFAULT_AD_CAPS.fullscreenMinIntervalMs;
  d[CAP_KEYS.fullscreenMaxPerSession] = DEFAULT_AD_CAPS.fullscreenMaxPerSession;
  d[CAP_KEYS.postPaywallQuietMs] = DEFAULT_AD_CAPS.postPaywallQuietMs;
  d[CAP_KEYS.rewardUnlockHours] = DEFAULT_AD_CAPS.rewardUnlockMs / 3_600_000;
  return d;
}

let overrides: Record<string, string> = {};
let started = false;

export function adUnitId(f: AdFormat): string {
  const remote = overrides[unitKey(platform(), f)]?.trim();
  return remote && UNIT_RE.test(remote) ? remote : defaultUnit(platform(), f);
}

function num(key: string, fallback: number, min: number): number {
  const raw = overrides[key];
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min ? n : fallback;
}

export function adCaps(): AdCaps {
  return {
    fullscreenMinIntervalMs: num(CAP_KEYS.fullscreenMinIntervalMs, DEFAULT_AD_CAPS.fullscreenMinIntervalMs, 0),
    fullscreenMaxPerSession: Math.floor(num(CAP_KEYS.fullscreenMaxPerSession, DEFAULT_AD_CAPS.fullscreenMaxPerSession, 0)),
    postPaywallQuietMs: num(CAP_KEYS.postPaywallQuietMs, DEFAULT_AD_CAPS.postPaywallQuietMs, 0),
    rewardUnlockMs: num(CAP_KEYS.rewardUnlockHours, DEFAULT_AD_CAPS.rewardUnlockMs / 3_600_000, 0) * 3_600_000,
  };
}

/** Fetch Remote Config once; failures (or no Firebase) keep the code defaults. */
export function loadAdRemoteConfig(): void {
  if (!adsEnabledPromise) adsEnabledPromise = fetchAdsEnabled();
  if (started || Platform.OS === 'web') return;
  started = true;
  void (async () => {
    try {
      const rc = await import('@react-native-firebase/remote-config');
      const inst = rc.getRemoteConfig();
      inst.defaultConfig = defaults();
      inst.settings = { ...inst.settings, minimumFetchIntervalMillis: 60 * 60 * 1000 };
      await rc.fetchAndActivate(inst);
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(rc.getAll(inst))) if (k.startsWith('admob_')) next[k] = v.asString();
      overrides = next;
    } catch {
      /* keep code defaults */
    }
  })();
}

// Ads are OFF unless Firebase Remote Config ads_enabled=true (real unit ids come from Remote Config).
let adsEnabled: boolean = false;
let adsEnabledPromise: Promise<boolean> | null = null;
async function fetchAdsEnabled(): Promise<boolean> {
  try {
    const rc = await import('@react-native-firebase/remote-config');
    const inst = rc.getRemoteConfig();
    inst.defaultConfig = { ...(inst.defaultConfig || {}), ads_enabled: false };
    await rc.fetchAndActivate(inst);
    const v = rc.getValue(inst, 'ads_enabled');
    adsEnabled = v.asBoolean() || String(v.asString()).trim().toLowerCase() === 'true';
  } catch (e) { adsEnabled = false; }
  return adsEnabled;
}
export function areAdsEnabled(): Promise<boolean> {
  if (!adsEnabledPromise) adsEnabledPromise = fetchAdsEnabled();
  return adsEnabledPromise;
}
