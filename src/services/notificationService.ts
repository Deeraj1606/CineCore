import { callCineCoreSync } from '../lib/supabase';
import { StudioNotification } from '../types/notifications';

export async function fetchNotifications(expectedUid?: string): Promise<{
  notifications: StudioNotification[];
  unreadCount: number;
}> {
  const res = await callCineCoreSync<{ notifications: StudioNotification[]; unreadCount: number }>(
    'list_notifications',
    {},
    { expectedUid }
  );
  return {
    notifications: res.notifications || [],
    unreadCount: typeof res.unreadCount === 'number' ? res.unreadCount : 0,
  };
}

export async function markNotificationsRead(
  params: { notificationIds?: string[]; all?: boolean },
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync('mark_notifications_read', params, { expectedUid });
}

export async function clearReadNotifications(expectedUid?: string): Promise<void> {
  await callCineCoreSync('clear_read_notifications', {}, { expectedUid });
}
