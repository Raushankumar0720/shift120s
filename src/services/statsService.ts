// src/services/statsService.ts
// Offline private statistics tracking for moments of paralysis broken.

import AsyncStorage from '@react-native-async-storage/async-storage';

const STATS_KEY = '@shift_user_stats';

export interface RecentStepEntry {
  step: string;
  timestamp: number;
  proofUri?: string;
}

export interface UserRescueStats {
  totalRescues: number;
  minutesBroken: number;
  lastRescueTimestamp?: number;
  recentSteps: RecentStepEntry[];
  rescueTimestamps?: number[];
}

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function getWinsThisWeek(stats: UserRescueStats): number {
  const cutoff = Date.now() - ONE_WEEK_MS;
  if (stats.rescueTimestamps && stats.rescueTimestamps.length > 0) {
    return stats.rescueTimestamps.filter((ts) => ts >= cutoff).length;
  }
  return stats.recentSteps.filter((s) => s.timestamp >= cutoff).length;
}

const DEFAULT_STATS: UserRescueStats = {
  totalRescues: 0,
  minutesBroken: 0,
  recentSteps: [],
};

export async function getUserStats(): Promise<UserRescueStats> {
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_STATS;
  }
}

export async function recordRescueCompleted(
  microStep?: string | null,
  proofUri?: string
): Promise<UserRescueStats> {
  try {
    const current = await getUserStats();
    const now = Date.now();
    const recentTimestamps = (current.rescueTimestamps || []).filter(
      (ts) => now - ts < ONE_WEEK_MS
    );
    const updated: UserRescueStats = {
      totalRescues: current.totalRescues + 1,
      minutesBroken: current.minutesBroken + 2, // each session is a 2-minute physical breakthrough
      lastRescueTimestamp: now,
      recentSteps: microStep
        ? [{ step: microStep, timestamp: now, proofUri }, ...current.recentSteps.slice(0, 9)]
        : current.recentSteps,
      rescueTimestamps: [now, ...recentTimestamps],
    };

    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.warn('[Stats Service] Error saving stats:', err);
    return DEFAULT_STATS;
  }
}

export async function attachProofToLatestRescue(proofUri: string): Promise<UserRescueStats> {
  try {
    const current = await getUserStats();
    if (current.recentSteps.length === 0) return current;
    const [latest, ...rest] = current.recentSteps;
    const updated: UserRescueStats = {
      ...current,
      recentSteps: [{ ...latest, proofUri }, ...rest],
    };
    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.warn('[Stats Service] Error attaching proof:', err);
    return DEFAULT_STATS;
  }
}
