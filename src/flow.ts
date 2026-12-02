export type FlowStage = 'onboarding' | 'paywall' | 'app';

/** What to show after storage and Pro status are known. Pro subscribers skip the intro paywall. */
export function visibleFlow(stage: FlowStage, pro: boolean): FlowStage {
  if (stage === 'paywall' && pro) return 'app';
  return stage;
}

export const ONBOARDING_STEPS = [
  {
    key: 'missions',
    emoji: '✅',
    title: 'Finish a mission to stop the alarm',
    body: 'Math, memory, typing, a shake, a photo, or a workout mission. The alarm keeps ringing until the mission is done.',
  },
  {
    key: 'sleep',
    emoji: '🌙',
    title: 'Naps and full nights',
    body: 'Start a sleep timer in one tap. Alarm Klock wakes you when it ends, and the mission still applies.',
  },
  {
    key: 'backups',
    emoji: '🔔',
    title: 'Backup rings',
    body: 'Follow-up alarms fire a minute apart. One missed notification is not the only chance to wake up. Alarm Klock does not show ads.',
  },
] as const;

export const PRO_POINTS = [
  'Unlimited alarms. The free plan includes 2.',
  'Every wake-up mission, including the ones marked Pro.',
] as const;

/** The paywall close button appears after this delay. */
export const PAYWALL_CLOSE_DELAY_MS = 3000;
