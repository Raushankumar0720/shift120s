// src/core/stuckQueueLogic.ts
// Pure, unit-testable Stuck Queue & Weekly Friction Report calculations.

import { FrictionEvent, StuckTask, TaskCategory, WeeklyFrictionSummary } from './types';

export const MAX_STUCK_SLOTS = 3;

export function inferTaskCategory(taskTitle: string): TaskCategory {
  if (/\b(email|inbox|reply|message|slack|call|phone|chat)\b/i.test(taskTitle)) return 'comms';
  if (/\b(clean|room|laundry|dishes|trash|tax|bill|errand|chore)\b/i.test(taskTitle)) return 'chores';
  if (/\b(code|bug|study|thesis|report|doc|write|work|project)\b/i.test(taskTitle)) return 'deep_work';
  return 'general';
}

export function addTaskToQueue(
  current: StuckTask[],
  title: string,
  now: number = Date.now()
): { added: boolean; queue: StuckTask[]; reason?: string } {
  const clean = title.trim();
  if (!clean) {
    return { added: false, queue: current, reason: 'Please enter a task.' };
  }
  if (current.length >= MAX_STUCK_SLOTS) {
    return {
      added: false,
      queue: current,
      reason: 'Your 3 Brain Offload slots are full. Finish or clear one first to keep overwhelm low.',
    };
  }
  const newTask: StuckTask = {
    id: `stuck_${now}_${Math.random().toString(36).slice(2, 6)}`,
    title: clean,
    lastStep: null,
    stepsCompleted: 0,
    createdAt: now,
    lastTouchedAt: now,
  };
  return { added: true, queue: [newTask, ...current] };
}

export function applyStuckTaskProgress(
  current: StuckTask[],
  id: string,
  lastStep: string,
  now: number = Date.now()
): StuckTask[] {
  return current.map((task) =>
    task.id === id
      ? {
          ...task,
          lastStep: lastStep.trim(),
          stepsCompleted: task.stepsCompleted + 1,
          lastTouchedAt: now,
        }
      : task
  );
}

export function removeStuckTask(current: StuckTask[], id: string): StuckTask[] {
  return current.filter((task) => task.id !== id);
}

function formatHourWindow(startHour: number): string {
  const fmt = (h: number) => {
    const mod = h % 24;
    if (mod === 0) return '12 AM';
    if (mod === 12) return '12 PM';
    return mod > 12 ? `${mod - 12} PM` : `${mod} AM`;
  };
  return `${fmt(startHour)} – ${fmt(startHour + 2)}`;
}

export function computeWeeklyFrictionSummary(
  events: FrictionEvent[],
  now: number = Date.now()
): WeeklyFrictionSummary {
  const weekCutoff = now - 7 * 24 * 60 * 60 * 1000;
  const weekEvents = events.filter((e) => e.timestamp >= weekCutoff);

  if (weekEvents.length === 0) {
    return {
      totalThisWeek: 0,
      resolvedThisWeek: 0,
      dangerZoneWindow: 'Not enough data yet',
      topUnblocker: 'Physiological Sigh',
      topCategory: 'Complete 1 rescue to unlock insights',
    };
  }

  const resolvedCount = weekEvents.filter((e) => e.resolved).length;
  const hourBuckets: Record<number, number> = {};
  const styleCounts: Record<string, number> = {};
  const catCounts: Record<string, number> = {};

  for (const ev of weekEvents) {
    const bucket = Math.floor(ev.hour / 2) * 2;
    hourBuckets[bucket] = (hourBuckets[bucket] || 0) + 1;
    styleCounts[ev.breathStyle] = (styleCounts[ev.breathStyle] || 0) + 1;
    const cat = inferTaskCategory(ev.taskTitle);
    catCounts[cat] = (catCounts[cat] || 0) + 1;
  }

  const topBucket = Number(
    Object.entries(hourBuckets).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 14
  );
  const topStyle =
    Object.entries(styleCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'sigh';
  const topCat =
    Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'general';

  const styleLabels: Record<string, string> = {
    sigh: 'Double Physiological Sigh',
    energize: 'Alertness Breath Reset',
    grounding: '4-2-4-2 Box Grounding',
  };
  const catLabels: Record<string, string> = {
    comms: 'Emails, Chats & Calls',
    deep_work: 'Deep Work & Study',
    chores: 'Chores, Bills & Admin',
    general: 'Everyday Tasks',
  };

  return {
    totalThisWeek: weekEvents.length,
    resolvedThisWeek: resolvedCount,
    dangerZoneWindow: formatHourWindow(topBucket),
    topUnblocker: styleLabels[topStyle] || 'Double Physiological Sigh',
    topCategory: catLabels[topCat] || 'Everyday Tasks',
  };
}
