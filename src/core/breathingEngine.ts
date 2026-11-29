// src/core/breathingEngine.ts
// Pure breathing state-machine definitions (zero UI/RN dependencies).

import { BreathStyle } from './types';

export interface BreathPhase {
  label: string;
  voiceCue?: string;
  durationMs: number;
  secondsLabel: number;
  haptic: 'light' | 'medium' | 'success';
  targetScale: number;
  targetOpacity: number;
  targetGlow: number;
}

export interface BreathPlan {
  style: BreathStyle;
  cycles: number;
  cyclePrefix: string;
  phases: BreathPhase[];
}

export const BREATH_PLANS: Record<BreathStyle, BreathPlan> = {
  sigh: {
    style: 'sigh',
    cycles: 2,
    cyclePrefix: 'Cycle',
    phases: [
      {
        label: 'Deep inhale through nose',
        voiceCue: 'Deep inhale through your nose.',
        durationMs: 3000,
        secondsLabel: 3,
        haptic: 'light',
        targetScale: 0.84,
        targetOpacity: 0.9,
        targetGlow: 0.6,
      },
      {
        label: 'Sharp top-up inhale',
        voiceCue: 'Top up.',
        durationMs: 1500,
        secondsLabel: 2,
        haptic: 'medium',
        targetScale: 1.0,
        targetOpacity: 1.0,
        targetGlow: 1.0,
      },
      {
        label: 'Long, slow exhale through mouth...',
        voiceCue: 'Long, slow exhale.',
        durationMs: 6500,
        secondsLabel: 7,
        haptic: 'success',
        targetScale: 0.45,
        targetOpacity: 0.55,
        targetGlow: 0.3,
      },
    ],
  },
  energize: {
    style: 'energize',
    cycles: 2,
    cyclePrefix: 'Alertness Cycle',
    phases: [
      {
        label: 'Deep inhale + lift your posture',
        voiceCue: 'Deep inhale, lift your posture.',
        durationMs: 3500,
        secondsLabel: 4,
        haptic: 'medium',
        targetScale: 1.0,
        targetOpacity: 0.95,
        targetGlow: 0.95,
      },
      {
        label: 'Hold & roll shoulders back',
        durationMs: 2000,
        secondsLabel: 2,
        haptic: 'light',
        targetScale: 1.0,
        targetOpacity: 0.95,
        targetGlow: 0.95,
      },
      {
        label: 'Slow, energizing exhale',
        voiceCue: 'Exhale.',
        durationMs: 4000,
        secondsLabel: 4,
        haptic: 'success',
        targetScale: 0.48,
        targetOpacity: 0.5,
        targetGlow: 0.35,
      },
    ],
  },
  grounding: {
    style: 'grounding',
    cycles: 2,
    cyclePrefix: 'Grounding Cycle',
    phases: [
      {
        label: 'Inhale slowly — plant both feet',
        voiceCue: 'Inhale slowly.',
        durationMs: 4000,
        secondsLabel: 4,
        haptic: 'light',
        targetScale: 1.0,
        targetOpacity: 0.95,
        targetGlow: 0.9,
      },
      {
        label: 'Hold steady',
        durationMs: 2000,
        secondsLabel: 2,
        haptic: 'medium',
        targetScale: 1.0,
        targetOpacity: 0.95,
        targetGlow: 0.9,
      },
      {
        label: 'Slow exhale — drop shoulders',
        voiceCue: 'Slow exhale.',
        durationMs: 4000,
        secondsLabel: 4,
        haptic: 'success',
        targetScale: 0.45,
        targetOpacity: 0.5,
        targetGlow: 0.3,
      },
      {
        label: 'Rest empty — feel grounded',
        durationMs: 2000,
        secondsLabel: 2,
        haptic: 'light',
        targetScale: 0.45,
        targetOpacity: 0.5,
        targetGlow: 0.3,
      },
    ],
  },
};
