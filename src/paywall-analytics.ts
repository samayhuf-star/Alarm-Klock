export type PaywallPlacement =
  | { context: 'post_onboarding' }
  | { context: 'daily' }
  | { context: 'usage' }
  | { context: 'settings' };

export function paywallPlacementParams(placement: PaywallPlacement): Record<string, string> {
  return { placement: placement.context };
}