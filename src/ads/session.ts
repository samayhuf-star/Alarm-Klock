import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'alarmklock.ads.hasCompletedSession';
let isFirst = true;

/** First launch after install = first session (no app-open / interstitial). */
export async function loadAdSessionState(): Promise<boolean> {
  try { isFirst = (await AsyncStorage.getItem(KEY)) !== '1'; } catch { isFirst = true; }
  return isFirst;
}
export const isFirstAdSession = () => isFirst;

/** Call when the app goes to background: the next launch is no longer the first. */
export async function markAdSessionCompleted(): Promise<void> {
  if (!isFirst) return;
  try { await AsyncStorage.setItem(KEY, '1'); } catch { /* best-effort */ }
}
