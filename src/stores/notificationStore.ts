// src/stores/notificationStore.ts
import { create } from 'zustand';
import { getUnreadCount } from '../services/notificationService';

interface NotificationState {
  unreadCount: number;
  unreadMessages: number;
  unseenMatches: number;
  loading: boolean;
  fetchUnreadCount: (userId: string) => Promise<void>;
  setUnreadCount: (count: number) => void;
  setUnreadMessages: (count: number) => void;
  setUnseenMatches: (count: number) => void;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  unreadCount: 0,
  unreadMessages: 0,
  unseenMatches: 0,
  loading: false,

  fetchUnreadCount: async (userId: string) => {
    if (!userId) {
      set({ unreadCount: 0 });
      return;
    }
    set({ loading: true });
    try {
      const count = await getUnreadCount(userId);
      set({ unreadCount: typeof count === 'number' ? count : 0 });
    } catch {
      set({ unreadCount: 0 });
    } finally {
      set({ loading: false });
    }
  },

  setUnreadCount: (count: number) => {
    set({ unreadCount: typeof count === 'number' ? count : 0 });
  },

  setUnreadMessages: (count: number) => {
    set({ unreadMessages: typeof count === 'number' ? count : 0 });
  },

  setUnseenMatches: (count: number) => {
    set({ unseenMatches: typeof count === 'number' ? count : 0 });
  },

  reset: () => set({ unreadCount: 0, unreadMessages: 0, unseenMatches: 0, loading: false }),
}));