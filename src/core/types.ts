// src/core/types.ts
// Pure TypeScript domain types (zero React Native / platform dependencies).

export type WorkContext = 'mobile' | 'laptop' | 'hybrid';
export type BreathStyle = 'sigh' | 'energize' | 'grounding';
export type PrimaryFriction = 'comms' | 'deep_work' | 'chores';
export type TaskCategory = 'comms' | 'deep_work' | 'chores' | 'general';
export type FreezeLevel = 'mild' | 'stuck' | 'frozen';

export interface StuckTask {
  id: string;
  title: string;
  lastStep: string | null;
  stepsCompleted: number;
  createdAt: number;
  lastTouchedAt: number;
}

export interface FrictionEvent {
  timestamp: number;
  hour: number;
  breathStyle: BreathStyle;
  taskTitle: string;
  resolved: boolean;
}

export interface WeeklyFrictionSummary {
  totalThisWeek: number;
  resolvedThisWeek: number;
  dangerZoneWindow: string;
  topUnblocker: string;
  topCategory: string;
}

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

export interface SubscriptionState {
  hasCompletedOnboarding: boolean;
  frictionScore: number;
  frictionProfile: string;
  workContext: WorkContext;
  breathStyle: BreathStyle;
  defaultLockIn: boolean;
  primaryFriction: PrimaryFriction;
  customNotes: string[];
  isPro: boolean;
  weeklyRescuesUsed: number;
  weeklyRescuesRemaining: number;
}
