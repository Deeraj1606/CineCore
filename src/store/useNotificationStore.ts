import { create } from 'zustand';
import {
  clearReadNotifications,
  fetchNotifications,
  markNotificationsRead,
} from '../services/notificationService';
import { StudioNotification } from '../types/notifications';

let pollTimer: ReturnType<typeof globalThis.setInterval> | null = null;
let notifEpoch = 0;

interface NotificationState {
  uid: string | null;
  notifications: StudioNotification[];
  unreadCount: number;
  loading: boolean;

  startPollingForUser: (uid: string) => void;
  stopPolling: () => void;
  refreshNow: () => Promise<void>;
  markOneRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  clearRead: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  uid: null,
  notifications: [],
  unreadCount: 0,
  loading: false,

  startPollingForUser: (uid) => {
    notifEpoch++;
    if (pollTimer) {
      globalThis.clearInterval(pollTimer);
      pollTimer = null;
    }
    set({ uid, notifications: [], unreadCount: 0 });
    void get().refreshNow();

    pollTimer = globalThis.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void get().refreshNow();
    }, 25_000);
  },

  stopPolling: () => {
    notifEpoch++;
    if (pollTimer) {
      globalThis.clearInterval(pollTimer);
      pollTimer = null;
    }
    set({ uid: null, notifications: [], unreadCount: 0, loading: false });
  },

  refreshNow: async () => {
    const uid = get().uid;
    if (!uid) return;
    const myEpoch = notifEpoch;
    try {
      const { notifications, unreadCount } = await fetchNotifications(uid);
      if (myEpoch !== notifEpoch || get().uid !== uid) return;
      set({ notifications, unreadCount });
    } catch {
      // silent background polling — never disturb the user
    }
  },

  markOneRead: async (id) => {
    const uid = get().uid;
    if (!uid) return;
    set((s) => {
      const next = s.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      return {
        notifications: next,
        unreadCount: next.reduce((acc, n) => acc + (n.isRead ? 0 : 1), 0),
      };
    });
    try {
      await markNotificationsRead({ notificationIds: [id] }, uid);
    } catch {
      // ignore
    }
  },

  markAllRead: async () => {
    const uid = get().uid;
    if (!uid) return;
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));
    try {
      await markNotificationsRead({ all: true }, uid);
    } catch {
      // ignore
    }
  },

  clearRead: async () => {
    const uid = get().uid;
    if (!uid) return;
    set((s) => ({
      notifications: s.notifications.filter((n) => !n.isRead),
    }));
    try {
      await clearReadNotifications(uid);
    } catch {
      // ignore
    }
  },
}));
