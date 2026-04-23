import { Platform } from 'react-native';

import * as Notifications from 'expo-notifications';

export type PresenceReminderEvent = {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
};

const CHANNEL_ID = 'presence-reminders';
const CATEGORY_ID = 'presence-confirmation';
const MINUTES_BEFORE_EVENT = 60;

function parseEventDateTime(date: string, time: string) {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0);
}

function getReminderDate(date: string, time: string) {
  const eventDateTime = parseEventDateTime(date, time);
  if (!eventDateTime) return null;

  const reminderDate = new Date(eventDateTime.getTime() - MINUTES_BEFORE_EVENT * 60_000);
  const minDelayMs = 60_000;

  if (reminderDate.getTime() < Date.now() + minDelayMs) {
    return new Date(Date.now() + minDelayMs);
  }

  return reminderDate;
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Confirmação de presença',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#2463EB',
  });
}

export async function ensurePresenceNotificationCategory() {
  await Notifications.setNotificationCategoryAsync(CATEGORY_ID, [
    {
      identifier: 'confirm_presence',
      buttonTitle: 'Confirmar presença',
      options: {
        opensAppToForeground: true,
      },
    },
  ]);
}

export async function schedulePresenceReminder(event: PresenceReminderEvent) {
  await ensureAndroidChannel();
  await ensurePresenceNotificationCategory();

  await cancelPresenceReminder(event.id);

  const triggerDate = getReminderDate(event.date, event.time);
  if (!triggerDate) {
    return { ok: false, reason: 'invalid_date' as const };
  }

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Confirme sua presença',
      body: `${event.title} começa em breve. Toque para abrir e confirmar presença.`,
      data: {
        eventId: event.id,
        action: 'confirm_presence',
      },
      categoryIdentifier: CATEGORY_ID,
      sound: true,
    },
    trigger: triggerDate,
  });

  return { ok: true as const, notificationId };
}

export async function cancelPresenceReminder(eventId: string) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const matches = scheduled.filter((item) => item.content.data?.eventId === eventId && item.content.data?.action === 'confirm_presence');

  await Promise.all(matches.map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));

  return { ok: true as const, removed: matches.length };
}

export async function syncPresenceReminder(event: PresenceReminderEvent, enabled: boolean) {
  if (enabled) {
    return schedulePresenceReminder(event);
  }

  await cancelPresenceReminder(event.id);
  return { ok: true as const };
}
