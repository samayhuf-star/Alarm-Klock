import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { reminderPlan, REMINDER_KEY_PREFIX } from './reminder-plan';

const PREF_KEY = 'reminders.enabled.v1';

export async function remindersEnabled(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(PREF_KEY)) !== '0'; } catch { return true; }
}

async function cancelReminders() {
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  for (const n of all) {
    if (String(n.content.data?.kind ?? '').startsWith(REMINDER_KEY_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {});
    }
  }
}

/** (Re)schedule the 3 daily helpful reminders, or cancel them when the user opted out. */
export async function syncReminders(): Promise<void> {
  await cancelReminders();
  if (!(await remindersEnabled())) return;
  const perm = await Notifications.getPermissionsAsync().catch(() => null);
  if (!perm?.granted) return;
  for (const r of reminderPlan()) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { kind: `${REMINDER_KEY_PREFIX}${r.id}` } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: r.hour, minute: r.minute },
    });
  }
}

export async function setRemindersEnabled(on: boolean): Promise<void> {
  await AsyncStorage.setItem(PREF_KEY, on ? '1' : '0');
  await syncReminders();
}
