export type PaywallPlacement =
  | { context: 'onboarding_after_screen'; screen_index: number }
  | { context: 'onboarding_end' }
  | { context: 'manual' };

export function paywallPlacementParams(placement: PaywallPlacement): Record<string, string | number> {
  if (placement.context === 'onboarding_after_screen') {
    return { placement: 'onboarding_after_screen', screen_index: placement.screen_index };
  }
  if (placement.context === 'onboarding_end') return { placement: 'onboarding_end' };
  return { placement: 'manual' };
}