/** Pure plan for the daily helpful local notifications (3 per day, opt-out in Settings). */
export const REMINDER_KEY_PREFIX = 'daily-reminder:';

export type Reminder = { id: string; hour: number; minute: number; title: string; body: string };

export function reminderPlan(): Reminder[] {
  return [
    { id: 'morning', hour: 8, minute: 30, title: 'Good morning ☀️', body: 'Check your alarms for tomorrow and keep your wake-up streak going.' },
    { id: 'afternoon', hour: 15, minute: 0, title: 'Wake-up tip', body: 'Try a new mission today: a brain puzzle or a quick workout makes mornings easier.' },
    { id: 'evening', hour: 21, minute: 30, title: 'Wind down 🌙', body: 'Set tomorrow’s alarm and put your phone across the room. Sleep well.' },
  ];
}
