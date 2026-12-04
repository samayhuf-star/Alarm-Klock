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

/** Onboarding questions. Each answer shapes the first alarm the app sets up for the user. */
export type Struggle = 'snooze' | 'sleepThrough' | 'groggy' | 'irregular';
export type DaysChoice = 'weekdays' | 'everyday' | 'weekends';
export type OnboardingAnswers = { struggle: Struggle; hour: number; minute: number; days: DaysChoice; mission: 'math' | 'memory' | 'typing' | 'shake' | 'surprise' };

export const STRUGGLE_OPTIONS: { id: Struggle; label: string; tip: string }[] = [
  { id: 'snooze', label: 'I hit snooze again and again', tip: 'No snooze button: the alarm stops only when the mission is done.' },
  { id: 'sleepThrough', label: 'I sleep through my alarm', tip: 'Backup rings fire a minute apart, so one missed sound is not the end.' },
  { id: 'groggy', label: 'I wake up groggy', tip: 'A short brain mission gets your head working before you get up.' },
  { id: 'irregular', label: 'My wake-up time keeps changing', tip: 'Set different alarms for different days, and nap timers in one tap.' },
];
export const DAYS_OPTIONS: { id: DaysChoice; label: string; days: number[] }[] = [
  { id: 'weekdays', label: 'Weekdays (Mon to Fri)', days: [2, 3, 4, 5, 6] },
  { id: 'everyday', label: 'Every day', days: [1, 2, 3, 4, 5, 6, 7] },
  { id: 'weekends', label: 'Weekends only', days: [1, 7] },
];
export const MISSION_OPTIONS: { id: OnboardingAnswers['mission']; label: string; desc: string }[] = [
  { id: 'math', label: 'Math', desc: 'Solve 3 sums' },
  { id: 'memory', label: 'Memory', desc: 'Repeat a pattern' },
  { id: 'typing', label: 'Typing', desc: 'Type a short phrase' },
  { id: 'shake', label: 'Shake', desc: 'Shake the phone 30 times' },
  { id: 'surprise', label: 'Surprise me', desc: 'A different mission every morning' },
];

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** The first alarm, built from the onboarding answers. Uses only free missions. */
export function alarmFromAnswers(a: OnboardingAnswers, id: string = String(Date.now())) {
  const days = DAYS_OPTIONS.find((d) => d.id === a.days)?.days ?? [2, 3, 4, 5, 6];
  return { id, hour: a.hour, minute: a.minute, label: 'Wake up', enabled: true, days, missions: [a.mission], notifIds: [] as string[], gentle: a.struggle !== 'sleepThrough' };
}

export const PRO_POINTS = [
  'Unlimited alarms. The free plan includes 2.',
  'Every wake-up mission, including the ones marked Pro.',
] as const;

/** The paywall close button appears after this delay. */
export const PAYWALL_CLOSE_DELAY_MS = 3000;
