import * as SecureStore from 'expo-secure-store';

const SECURE_KEY = 'lifetime_app_trial_started_at_v1';
export const LIFETIME_APP_TRIAL_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type LifetimeTrialState = 'eligible' | 'active' | 'expired';

function parseStart(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export async function readLifetimeTrialStart(): Promise<number | null> {
  try {
    return parseStart(await SecureStore.getItemAsync(SECURE_KEY));
  } catch {
    return null;
  }
}

export async function getLifetimeTrialState(): Promise<LifetimeTrialState> {
  const start = await readLifetimeTrialStart();
  if (start == null) return 'eligible';
  const elapsedDays = (Date.now() - start) / MS_PER_DAY;
  return elapsedDays < LIFETIME_APP_TRIAL_DAYS ? 'active' : 'expired';
}

export async function isLifetimeTrialActive(): Promise<boolean> {
  return (await getLifetimeTrialState()) === 'active';
}

export async function isLifetimeTrialExpired(): Promise<boolean> {
  return (await getLifetimeTrialState()) === 'expired';
}

export async function startLifetimeAppTrial(): Promise<void> {
  const existing = await readLifetimeTrialStart();
  if (existing != null) return;
  await SecureStore.setItemAsync(SECURE_KEY, new Date().toISOString());
}