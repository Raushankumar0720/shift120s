// src/services/reminderService.ts
// Gentle, zero-shame daily check-in reminder via expo-notifications.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const REMINDER_ENABLED_KEY = '@shift_daily_reminder_enabled';
const REMINDER_PRESET_KEY = '@shift_daily_reminder_preset';
const REMINDER_HOUR_KEY = '@shift_daily_reminder_hour';
const REMINDER_MINUTE_KEY = '@shift_daily_reminder_minute';
const REMINDER_ID_KEY = '@shift_daily_reminder_notif_id';
const PINNED_ENABLED_KEY = '@shift_pinned_panic_enabled';
const PINNED_ID_KEY = '@shift_pinned_panic_notif_id';

export type ReminderPreset = '9:30' | '14:00' | '19:00';

export const REMINDER_PRESET_LABELS: Record<ReminderPreset, { label: string; hour: number; minute: number }> = {
  '9:30': { label: '9:30 AM', hour: 9, minute: 30 },
  '14:00': { label: '2:00 PM', hour: 14, minute: 0 },
  '19:00': { label: '7:00 PM', hour: 19, minute: 0 },
};

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

export function formatReminderTime(hour: number, minute: number): string {
  const safeHour = ((hour % 24) + 24) % 24;
  const safeMin = ((minute % 60) + 60) % 60;
  const period = safeHour >= 12 ? 'PM' : 'AM';
  const h12 = safeHour % 12 === 0 ? 12 : safeHour % 12;
  return `${h12}:${String(safeMin).padStart(2, '0')} ${period}`;
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  try {
    const [enabledStr, presetStr, hourStr, minStr] = await Promise.all([
      AsyncStorage.getItem(REMINDER_ENABLED_KEY),
      AsyncStorage.getItem(REMINDER_PRESET_KEY),
      AsyncStorage.getItem(REMINDER_HOUR_KEY),
      AsyncStorage.getItem(REMINDER_MINUTE_KEY),
    ]);

    let hour = 9;
    let minute = 30;
    if (hourStr !== null && minStr !== null) {
      const parsedH = Number(hourStr);
      const parsedM = Number(minStr);
      if (Number.isInteger(parsedH) && parsedH >= 0 && parsedH <= 23) hour = parsedH;
      if (Number.isInteger(parsedM) && parsedM >= 0 && parsedM <= 59) minute = parsedM;
    } else if (presetStr === '9:30' || presetStr === '14:00' || presetStr === '19:00') {
      hour = REMINDER_PRESET_LABELS[presetStr].hour;
      minute = REMINDER_PRESET_LABELS[presetStr].minute;
    }

    return {
      enabled: enabledStr === 'true',
      hour,
      minute,
    };
  } catch {
    return { enabled: false, hour: 9, minute: 30 };
  }
}

export async function setDailyReminder(
  enabled: boolean,
  hour: number,
  minute: number
): Promise<ReminderSettings> {
  const safeHour = Math.max(0, Math.min(23, Math.floor(hour)));
  const safeMinute = Math.max(0, Math.min(59, Math.floor(minute)));

  try {
    const prevId = await AsyncStorage.getItem(REMINDER_ID_KEY);
    if (prevId) {
      await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
      await AsyncStorage.removeItem(REMINDER_ID_KEY);
    }

    if (enabled) {
      const perm = await Notifications.requestPermissionsAsync();
      if (!perm.granted) {
        await AsyncStorage.setItem(REMINDER_ENABLED_KEY, 'false');
        return { enabled: false, hour: safeHour, minute: safeMinute };
      }

      const notifId = await Notifications.scheduleNotificationAsync({
        content: {
          title: '🌱 Got 1 task you are putting off?',
          body: 'Shrink it into one tiny physical step in 60 seconds.',
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: safeHour,
          minute: safeMinute,
        },
      });
      await AsyncStorage.setItem(REMINDER_ID_KEY, notifId);
    }

    await Promise.all([
      AsyncStorage.setItem(REMINDER_ENABLED_KEY, enabled ? 'true' : 'false'),
      AsyncStorage.setItem(REMINDER_HOUR_KEY, String(safeHour)),
      AsyncStorage.setItem(REMINDER_MINUTE_KEY, String(safeMinute)),
    ]);

    return { enabled, hour: safeHour, minute: safeMinute };
  } catch (err) {
    console.warn('[ReminderService] Error updating reminder:', err);
    return { enabled: false, hour: safeHour, minute: safeMinute };
  }
}

export async function getPinnedPanicEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PINNED_ENABLED_KEY)) === 'true';
  } catch {
    return false;
  }
}

export async function setPinnedPanicNotification(enabled: boolean): Promise<boolean> {
  try {
    const prevId = await AsyncStorage.getItem(PINNED_ID_KEY);
    if (prevId) {
      await Notifications.dismissNotificationAsync(prevId).catch(() => {});
      await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
      await AsyncStorage.removeItem(PINNED_ID_KEY);
    }

    if (enabled) {
      const perm = await Notifications.requestPermissionsAsync();
      if (!perm.granted) {
        await AsyncStorage.setItem(PINNED_ENABLED_KEY, 'false');
        return false;
      }

      const notifId = await Notifications.scheduleNotificationAsync({
        content: {
          title: '🧊 Frozen? Tap to reset in 120s',
          body: 'Shift is ready when you hit a wall. One breath, one tiny step.',
          sticky: true,
          sound: false,
        },
        trigger: null,
      });
      await AsyncStorage.setItem(PINNED_ID_KEY, notifId);
    }

    await AsyncStorage.setItem(PINNED_ENABLED_KEY, enabled ? 'true' : 'false');
    return enabled;
  } catch (err) {
    console.warn('[ReminderService] Error updating pinned shortcut:', err);
    return false;
  }
}
