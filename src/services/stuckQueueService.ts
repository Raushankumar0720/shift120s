// src/services/stuckQueueService.ts
// AsyncStorage persistence adapter around pure src/core/stuckQueueLogic.ts

import AsyncStorage from '@react-native-async-storage/async-storage';
import { BreathStyle, FrictionEvent, StuckTask, WeeklyFrictionSummary } from '@/core/types';
import {
  addTaskToQueue,
  applyStuckTaskProgress,
  computeWeeklyFrictionSummary,
  inferTaskCategory,
  MAX_STUCK_SLOTS,
  removeStuckTask,
} from '@/core/stuckQueueLogic';

export { MAX_STUCK_SLOTS, inferTaskCategory };
export type { StuckTask, FrictionEvent, WeeklyFrictionSummary };

const STUCK_QUEUE_KEY = '@shift_stuck_queue_v1';
const FRICTION_EVENTS_KEY = '@shift_friction_events_v1';
const COACHING_MEMORY_KEY = '@shift_coaching_memory_v1';

export async function getStuckQueue(): Promise<StuckTask[]> {
  try {
    const raw = await AsyncStorage.getItem(STUCK_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function addStuckTask(
  title: string
): Promise<{ added: boolean; queue: StuckTask[]; reason?: string }> {
  const current = await getStuckQueue();
  const res = addTaskToQueue(current, title);
  if (res.added) {
    await AsyncStorage.setItem(STUCK_QUEUE_KEY, JSON.stringify(res.queue));
  }
  return res;
}

export async function updateStuckTaskProgress(
  id: string,
  lastStep: string
): Promise<StuckTask[]> {
  const current = await getStuckQueue();
  const updated = applyStuckTaskProgress(current, id, lastStep);
  await AsyncStorage.setItem(STUCK_QUEUE_KEY, JSON.stringify(updated));
  return updated;
}

export async function resolveStuckTask(id: string): Promise<StuckTask[]> {
  const current = await getStuckQueue();
  const updated = removeStuckTask(current, id);
  await AsyncStorage.setItem(STUCK_QUEUE_KEY, JSON.stringify(updated));
  return updated;
}

export async function logFrictionEvent(event: FrictionEvent): Promise<void> {
  try {
    const existing = await getFrictionEvents();
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const updated = [event, ...existing.filter((e) => e.timestamp >= cutoff)].slice(0, 200);
    await AsyncStorage.setItem(FRICTION_EVENTS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('[StuckQueue] Error logging friction event:', err);
  }
}

export async function getFrictionEvents(): Promise<FrictionEvent[]> {
  try {
    const raw = await AsyncStorage.getItem(FRICTION_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function recordCoachingSuccess(taskTitle: string, breathStyle: BreathStyle): Promise<void> {
  try {
    const category = inferTaskCategory(taskTitle);
    const raw = await AsyncStorage.getItem(COACHING_MEMORY_KEY);
    const memory = raw ? JSON.parse(raw) : {};
    memory[category] = breathStyle;
    await AsyncStorage.setItem(COACHING_MEMORY_KEY, JSON.stringify(memory));
  } catch {}
}

export async function getRecommendedBreathForTask(
  taskTitle?: string
): Promise<{ breathStyle: BreathStyle; reason: string } | null> {
  if (!taskTitle) return null;
  try {
    const category = inferTaskCategory(taskTitle);
    const raw = await AsyncStorage.getItem(COACHING_MEMORY_KEY);
    if (!raw) return null;
    const memory = JSON.parse(raw);
    const style = memory[category];
    if (style === 'sigh' || style === 'energize' || style === 'grounding') {
      const catLabel =
        category === 'comms'
          ? 'messages & calls'
          : category === 'chores'
          ? 'chores & admin'
          : category === 'deep_work'
          ? 'focused work'
          : 'similar tasks';
      const styleLabel =
        style === 'sigh'
          ? 'Physiological Sigh'
          : style === 'energize'
          ? 'Alertness Reset'
          : 'Box Grounding';
      return {
        breathStyle: style,
        reason: `Adaptive Coach: ${styleLabel} unblocked ${catLabel} for you last time.`,
      };
    }
  } catch {}
  return null;
}

export async function getWeeklyFrictionSummary(): Promise<WeeklyFrictionSummary> {
  const events = await getFrictionEvents();
  return computeWeeklyFrictionSummary(events);
}

/**
 * Returns up to `limit` unique recent task titles from local friction history
 * so returning users get 1-tap chips for their real recurring tasks.
 */
export async function getRecentTaskPrompts(limit = 2): Promise<string[]> {
  try {
    const events = await getFrictionEvents();
    const seen = new Set<string>();
    const results: string[] = [];
    for (const ev of events) {
      const clean = (ev.taskTitle || '').trim();
      if (!clean || clean.toLowerCase() === 'rescue session') continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        results.push(clean);
        if (results.length >= limit) break;
      }
    }
    return results;
  } catch {
    return [];
  }
}
