
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { isRewardUnlockActive } from '../ad-gate';
import { adCaps } from './remoteConfig';

/** Features a free user can unlock for a limited time by watching a rewarded ad. */
export type RewardFeature = 'pro_missions';

const key = (f: RewardFeature) => 'alarmklock.ads.rewardUnlock.' + f;
const cache: Partial<Record<RewardFeature, number | null>> = {};
const listeners = new Set<() => void>();

export async function loadRewardUnlock(f: RewardFeature): Promise<number | null> {
  if (cache[f] !== undefined) return cache[f] ?? null;
  try {
    const raw = await AsyncStorage.getItem(key(f));
    cache[f] = raw ? Number(raw) || null : null;
  } catch {
    cache[f] = null;
  }
  listeners.forEach((l) => l());
  return cache[f] ?? null;
}

export async function grantRewardUnlock(f: RewardFeature, now = Date.now()): Promise<number> {
  const until = now + adCaps().rewardUnlockMs;
  cache[f] = until;
  try { await AsyncStorage.setItem(key(f), String(until)); } catch { /* best-effort */ }
  listeners.forEach((l) => l());
  return until;
}

export function isRewardUnlocked(f: RewardFeature, now = Date.now()): boolean {
  return isRewardUnlockActive(cache[f] ?? null, now);
}

/** React hook: true while the rewarded unlock for this feature is active. */
export function useRewardUnlock(f: RewardFeature): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    void loadRewardUnlock(f);
    const t = setInterval(l, 60 * 1000);
    return () => { listeners.delete(l); clearInterval(t); };
  }, [f]);
  return isRewardUnlocked(f);
}
