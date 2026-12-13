import { isLifetimeTrialActive } from './lifetime-trial';
import { hasStorePremium, purchasesReady } from './purchases';

export async function computePremiumAccess(): Promise<boolean> {
  if (await isLifetimeTrialActive()) return true;
  if (!purchasesReady()) return false;
  return hasStorePremium();
}