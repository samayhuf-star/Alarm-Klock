import AsyncStorage from '@react-native-async-storage/async-storage';

/** Show automatic paywall again after this many key actions (unless daily gate fires first). */
export const PAYWALL_KEY_ACTIONS_BEFORE_PROMPT = 5;

const LAST_AUTO_DATE = 'paywall.auto.lastDate.v1';
const KEY_ACTION_COUNT = 'paywall.auto.keyActions.v1';

let shownThisSession = false;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function markPaywallShownThisSession() {
  shownThisSession = true;
}

export async function markAutomaticPaywallShown() {
  shownThisSession = true;
  await AsyncStorage.multiSet([
    [LAST_AUTO_DATE, todayKey()],
    [KEY_ACTION_COUNT, '0'],
  ]);
}

export async function recordPaywallKeyAction(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY_ACTION_COUNT);
    const next = (raw ? Number.parseInt(raw, 10) : 0) + 1;
    if (Number.isFinite(next)) await AsyncStorage.setItem(KEY_ACTION_COUNT, String(next));
  } catch {
    // Ignore persistence errors for gate counters.
  }
}

export type AutoPaywallReason = 'daily' | 'usage';

export async function peekAutomaticPaywallReason(isStorePaid: boolean): Promise<AutoPaywallReason | null> {
  if (isStorePaid || shownThisSession) return null;
  try {
    const [lastDate, rawCount] = await AsyncStorage.multiGet([LAST_AUTO_DATE, KEY_ACTION_COUNT]);
    const today = todayKey();
    if (lastDate[1] !== today) return 'daily';
    const count = rawCount[1] ? Number.parseInt(rawCount[1], 10) : 0;
    if (Number.isFinite(count) && count >= PAYWALL_KEY_ACTIONS_BEFORE_PROMPT) return 'usage';
  } catch {
    return null;
  }
  return null;
}