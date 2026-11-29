// src/store/useShiftStore.ts
// Offline-first Zustand store syncing stats, subscription, Stuck Queue, and Weekly Report.

import { create } from 'zustand';
import {
  StuckTask,
  SubscriptionState,
  UserRescueStats,
  WeeklyFrictionSummary,
} from '@/core/types';
import { getUserStats } from '@/services/statsService';
import { getSubscriptionState } from '@/services/subscriptionService';
import {
  addStuckTask,
  getStuckQueue,
  getWeeklyFrictionSummary,
  resolveStuckTask,
} from '@/services/stuckQueueService';

interface ShiftStoreState {
  stats: UserRescueStats;
  subscription: SubscriptionState | null;
  stuckQueue: StuckTask[];
  weeklyReport: WeeklyFrictionSummary | null;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  parkTask: (title: string) => Promise<{ added: boolean; reason?: string }>;
  resolveTask: (id: string) => Promise<void>;
}

export const useShiftStore = create<ShiftStoreState>((set) => ({
  stats: { totalRescues: 0, minutesBroken: 0, recentSteps: [] },
  subscription: null,
  stuckQueue: [],
  weeklyReport: null,
  isHydrated: false,

  hydrate: async () => {
    const [stats, subscription, stuckQueue, weeklyReport] = await Promise.all([
      getUserStats(),
      getSubscriptionState(),
      getStuckQueue(),
      getWeeklyFrictionSummary(),
    ]);
    set({
      stats,
      subscription,
      stuckQueue,
      weeklyReport,
      isHydrated: true,
    });
  },

  parkTask: async (title: string) => {
    const res = await addStuckTask(title);
    if (res.added) {
      set({ stuckQueue: res.queue });
    }
    return { added: res.added, reason: res.reason };
  },

  resolveTask: async (id: string) => {
    const updated = await resolveStuckTask(id);
    set({ stuckQueue: updated });
  },
}));
