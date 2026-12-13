export type FlowStage = 'onboarding' | 'paywall' | 'app';

/** Pro subscribers skip onboarding and the post-onboarding paywall. */
export function visibleFlow(stage: FlowStage, pro: boolean): FlowStage {
  if (pro && (stage === 'onboarding' || stage === 'paywall')) return 'app';
  return stage;
}

export { PAYWALL_KEY_ACTIONS_BEFORE_PROMPT } from './paywall-gate';

export const ONBOARDING_STEPS = [
  {
    key: 'welcome',
    emoji: '⏰',
    title: 'Wake up for real',
    body: 'Alarm Klock is built for mornings when one tap on snooze is not enough. You finish a short mission before the alarm stops.',
  },
  {
    key: 'missions',
    emoji: '✅',
    title: 'Missions stop snoozing',
    body: 'Math, memory, typing, shake, photo, QR, and workout missions. The alarm keeps ringing until every selected mission is done.',
  },
  {
    key: 'brain',
    emoji: '🧠',
    title: 'Brain puzzles',
    body: 'Stroop, memory tiles, and typing challenges force your eyes open and your brain online before you leave bed.',
  },
  {
    key: 'body',
    emoji: '💪',
    title: 'Move to dismiss',
    body: 'Shake the phone, hold a plank, do squats, or walk steps. Your body has to participate, not just your thumb.',
  },
  {
    key: 'sleep',
    emoji: '🌙',
    title: 'Sleep timers and naps',
    body: 'Start a nap or full-night timer in one tap. When time is up, the same mission rules apply.',
  },
  {
    key: 'backups',
    emoji: '🔔',
    title: 'Backup rings',
    body: 'Follow-up notifications fire a minute apart so one missed alert is not your only chance to wake up.',
  },
  {
    key: 'sounds',
    emoji: '🎵',
    title: 'Sounds and gentle wake',
    body: 'Pick classic, digital, siren, rise, or chime tones. Optional gentle wake fades volume in over about 20 seconds.',
  },
  {
    key: 'streak',
    emoji: '🔥',
    title: 'Streaks that reward showing up',
    body: 'Complete a mission dismiss and build a wake-up streak on the home screen. Small wins add up.',
  },
  {
    key: 'pro',
    emoji: '✨',
    title: 'Go Pro when you are ready',
    body: 'Free includes 2 alarms and core missions. Pro unlocks unlimited alarms and every mission. Pro also removes all ads.',
  },
] as const;

export const PRO_POINTS = [
  'Unlimited alarms. The free plan includes 2.',
  'Every wake-up mission, including Pro-only challenges.',
  'Close any paywall and keep using the free plan. Pro removes all ads.',
] as const;