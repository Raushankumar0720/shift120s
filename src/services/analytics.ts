// src/services/analytics.ts
// Minimal local funnel analytics with timestamps and per-launch session IDs.

import AsyncStorage from '@react-native-async-storage/async-storage';

const ANALYTICS_KEY = '@shift_funnel_events_v1';

export const SESSION_ID = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

export type FunnelEventName =
  | 'app_open'
  | 'rescue_started'
  | 'breath_completed'
  | 'step_shown'
  | 'step_accepted'
  | 'anchor_completed'
  | 'paywall_viewed'
  | 'paywall_cta_clicked'
  | 'rescue_abandoned';

export const ALL_FUNNEL_EVENTS: FunnelEventName[] = [
  'app_open',
  'rescue_started',
  'breath_completed',
  'step_shown',
  'step_accepted',
  'anchor_completed',
  'paywall_viewed',
  'paywall_cta_clicked',
  'rescue_abandoned',
];

export interface FunnelEvent {
  name: FunnelEventName;
  timestamp: number;
  sessionId: string;
  props?: Record<string, string | number | boolean>;
}

export async function trackEvent(
  name: FunnelEventName,
  props?: Record<string, string | number | boolean>
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(ANALYTICS_KEY);
    const list: FunnelEvent[] = raw ? JSON.parse(raw) : [];
    const entry: FunnelEvent = {
      name,
      timestamp: Date.now(),
      sessionId: SESSION_ID,
      props,
    };
    const updated = [entry, ...list].slice(0, 500);
    await AsyncStorage.setItem(ANALYTICS_KEY, JSON.stringify(updated));
  } catch {
    // non-blocking
  }
}

export async function getFunnelEvents(): Promise<FunnelEvent[]> {
  try {
    const raw = await AsyncStorage.getItem(ANALYTICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function getFunnelSummary(): Promise<{
  counts: Record<FunnelEventName, number>;
  recent: FunnelEvent[];
}> {
  const events = await getFunnelEvents();
  const counts = ALL_FUNNEL_EVENTS.reduce((acc, name) => {
    acc[name] = 0;
    return acc;
  }, {} as Record<FunnelEventName, number>);

  for (const ev of events) {
    if (ev.name in counts) {
      counts[ev.name] += 1;
    }
  }
  return { counts, recent: events.slice(0, 12) };
}

export async function clearFunnelEvents(): Promise<void> {
  await AsyncStorage.removeItem(ANALYTICS_KEY);
}
