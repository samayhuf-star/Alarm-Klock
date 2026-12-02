export const PENDING_ONESIGNAL_APP_ID = 'PENDING';

/** Development signing uses the sandbox APNs environment. Preview and store builds use production. */
export function oneSignalMode(profile: string | undefined): 'development' | 'production' {
  if (!profile || profile === 'development') return 'development';
  return 'production';
}

/** Prefer a real env App ID, then config extra. Missing and PENDING both mean "do not initialize". */
export function resolveOneSignalAppId(envValue?: string | null, extraValue?: string | null): string | null {
  for (const raw of [envValue, extraValue]) {
    const id = (raw ?? '').trim();
    if (id && id.toUpperCase() !== PENDING_ONESIGNAL_APP_ID) return id;
  }
  return null;
}
