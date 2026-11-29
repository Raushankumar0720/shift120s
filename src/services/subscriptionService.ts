// src/services/subscriptionService.ts
// Manages Onboarding Diagnostic state, Pro Subscription (RevenueCat-ready), and 3-Rescue Weekly Gating.

import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_KEY = '@shift_onboarding_completed';
const FRICTION_SCORE_KEY = '@shift_friction_score';
const FRICTION_PROFILE_KEY = '@shift_friction_profile';
const IS_PRO_KEY = '@shift_is_pro';
const WEEKLY_USED_KEY = '@shift_weekly_rescues_used';
const WEEK_START_KEY = '@shift_week_start_timestamp';
const WORK_CONTEXT_KEY = '@shift_work_context';
const BREATH_STYLE_KEY = '@shift_breath_style';
const DEFAULT_LOCKIN_KEY = '@shift_default_lockin';
const PRIMARY_FRICTION_KEY = '@shift_primary_friction';
const CUSTOM_NOTES_KEY = '@shift_custom_notes';

export type WorkContext = 'mobile' | 'laptop' | 'hybrid';
export type BreathStyle = 'sigh' | 'energize' | 'grounding';
export type PrimaryFriction = 'comms' | 'deep_work' | 'chores';

export const FREE_WEEKLY_LIMIT = 3;
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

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

/**
 * Checks and rolls over the weekly 7-day counter if expired.
 */
async function syncWeeklyWindow(): Promise<{ used: number; weekStart: number }> {
  const now = Date.now();
  const weekStartStr = await AsyncStorage.getItem(WEEK_START_KEY);
  const usedStr = await AsyncStorage.getItem(WEEKLY_USED_KEY);

  let weekStart = weekStartStr ? parseInt(weekStartStr, 10) : now;
  let used = usedStr ? parseInt(usedStr, 10) : 0;

  // If 7 days have passed, reset the weekly usage
  if (!weekStartStr || now - weekStart >= ONE_WEEK_MS) {
    weekStart = now;
    used = 0;
    await AsyncStorage.setItem(WEEK_START_KEY, weekStart.toString());
    await AsyncStorage.setItem(WEEKLY_USED_KEY, '0');
  }

  return { used, weekStart };
}

export async function getSubscriptionState(): Promise<SubscriptionState> {
  try {
    const [
      onboarding,
      scoreStr,
      profile,
      isProStr,
      workCtxStr,
      breathStr,
      lockInStr,
      frictionStr,
      notesStr,
    ] = await Promise.all([
      AsyncStorage.getItem(ONBOARDING_KEY),
      AsyncStorage.getItem(FRICTION_SCORE_KEY),
      AsyncStorage.getItem(FRICTION_PROFILE_KEY),
      AsyncStorage.getItem(IS_PRO_KEY),
      AsyncStorage.getItem(WORK_CONTEXT_KEY),
      AsyncStorage.getItem(BREATH_STYLE_KEY),
      AsyncStorage.getItem(DEFAULT_LOCKIN_KEY),
      AsyncStorage.getItem(PRIMARY_FRICTION_KEY),
      AsyncStorage.getItem(CUSTOM_NOTES_KEY),
    ]);

    const { used } = await syncWeeklyWindow();
    const isPro = isProStr === 'true';
    const score = scoreStr ? parseInt(scoreStr, 10) : 78;
    const remaining = isPro ? 999 : Math.max(0, FREE_WEEKLY_LIMIT - used);
    const workContext: WorkContext =
      workCtxStr === 'mobile' || workCtxStr === 'laptop' || workCtxStr === 'hybrid'
        ? workCtxStr
        : 'hybrid';
    const breathStyle: BreathStyle =
      breathStr === 'sigh' || breathStr === 'energize' || breathStr === 'grounding'
        ? breathStr
        : 'sigh';
    const primaryFriction: PrimaryFriction =
      frictionStr === 'comms' || frictionStr === 'deep_work' || frictionStr === 'chores'
        ? frictionStr
        : 'deep_work';
    let customNotes: string[] = [];
    if (notesStr) {
      try {
        const parsed = JSON.parse(notesStr);
        if (Array.isArray(parsed)) customNotes = parsed;
      } catch {}
    }

    return {
      hasCompletedOnboarding: onboarding === 'true',
      frictionScore: score,
      frictionProfile: profile || 'High Initiation Resistance',
      workContext,
      breathStyle,
      defaultLockIn: lockInStr === 'true',
      primaryFriction,
      customNotes,
      isPro,
      weeklyRescuesUsed: used,
      weeklyRescuesRemaining: remaining,
    };
  } catch {
    return {
      hasCompletedOnboarding: false,
      frictionScore: 78,
      frictionProfile: 'High Initiation Resistance',
      workContext: 'hybrid',
      breathStyle: 'sigh',
      defaultLockIn: false,
      primaryFriction: 'deep_work',
      customNotes: [],
      isPro: false,
      weeklyRescuesUsed: 0,
      weeklyRescuesRemaining: FREE_WEEKLY_LIMIT,
    };
  }
}

export async function completeOnboarding(
  score: number,
  profile: string,
  workContext: WorkContext = 'hybrid',
  breathStyle: BreathStyle = 'sigh',
  defaultLockIn: boolean = false,
  primaryFriction: PrimaryFriction = 'deep_work',
  customNotes: string[] = []
): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(ONBOARDING_KEY, 'true'),
    AsyncStorage.setItem(FRICTION_SCORE_KEY, score.toString()),
    AsyncStorage.setItem(FRICTION_PROFILE_KEY, profile),
    AsyncStorage.setItem(WORK_CONTEXT_KEY, workContext),
    AsyncStorage.setItem(BREATH_STYLE_KEY, breathStyle),
    AsyncStorage.setItem(DEFAULT_LOCKIN_KEY, defaultLockIn ? 'true' : 'false'),
    AsyncStorage.setItem(PRIMARY_FRICTION_KEY, primaryFriction),
    AsyncStorage.setItem(CUSTOM_NOTES_KEY, JSON.stringify(customNotes)),
  ]);
}

export async function setProStatus(isPro: boolean): Promise<void> {
  await AsyncStorage.setItem(IS_PRO_KEY, isPro ? 'true' : 'false');
}

export async function canStartRescue(): Promise<{ allowed: boolean; remaining: number; isPro: boolean }> {
  const state = await getSubscriptionState();
  if (state.isPro) {
    return { allowed: true, remaining: 999, isPro: true };
  }
  const allowed = state.weeklyRescuesRemaining > 0;
  return {
    allowed,
    remaining: state.weeklyRescuesRemaining,
    isPro: false,
  };
}

export async function consumeRescueUse(): Promise<{ remaining: number; isPro: boolean }> {
  const isProStr = await AsyncStorage.getItem(IS_PRO_KEY);
  if (isProStr === 'true') {
    return { remaining: 999, isPro: true };
  }

  const { used } = await syncWeeklyWindow();
  const nextUsed = used + 1;
  await AsyncStorage.setItem(WEEKLY_USED_KEY, nextUsed.toString());
  const remaining = Math.max(0, FREE_WEEKLY_LIMIT - nextUsed);

  return { remaining, isPro: false };
}
