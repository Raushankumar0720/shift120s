// src/services/gemini.ts
// Live Gemini 2.5 Flash-Lite Task Deconstructor with Offline Somatic Fallback

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getOfflineAtomicStep, getOfflineChecklist } from '@/core/offlineHeuristics';
import { FreezeLevel } from '@/core/types';

const BACKEND_URL_KEY = '@shift_backend_url';

export const SYSTEM_DECONSTRUCTOR_PROMPT = `You are Shift's task deconstructor.
The user is feeling overwhelmed and stuck starting a task.
Your job is to shrink their dreaded task into EXACTLY ONE non-threatening, physically concrete micro-step.

STRICT CONSTRAINTS:
1. Must be strictly under 12 words.
2. Must start with an immediate physical action verb (e.g., "Open", "Stand", "Place", "Write", "Put", "Pick up").
3. Do NOT include planning, reasoning, or multi-steps (no "first... then...").
4. Make the physical barrier to start almost zero.
5. Never mention clinical or psychological terms.
6. Output ONLY the micro-step sentence. Do NOT use quotes or conversational filler.`;

export async function setBackendUrl(url: string): Promise<void> {
  const clean = url.trim();
  if (!clean) {
    await AsyncStorage.removeItem(BACKEND_URL_KEY);
    return;
  }
  if (!/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(clean)) {
    throw new Error('Backend proxy URL must use HTTPS.');
  }
  await AsyncStorage.setItem(BACKEND_URL_KEY, clean);
}

export async function getBackendUrl(): Promise<string | null> {
  const stored = await AsyncStorage.getItem(BACKEND_URL_KEY);
  if (stored && /^https:\/\//i.test(stored.trim())) return stored.trim();
  if (
    process.env.EXPO_PUBLIC_BACKEND_URL &&
    /^https:\/\//i.test(process.env.EXPO_PUBLIC_BACKEND_URL.trim())
  ) {
    return process.env.EXPO_PUBLIC_BACKEND_URL.trim();
  }
  return null;
}

export interface StepGenerationOptions {
  mode?: 'initial' | 'smaller' | 'next';
  previousStep?: string | null;
  frictionProfile?: string | null;
  workContext?: 'mobile' | 'laptop' | 'hybrid' | null;
  customNotes?: string[] | null;
  freezeLevel?: FreezeLevel;
}

/**
 * Deconstructs avoidance prompt into a single 2-minute physical micro-step (<12 words).
 * Supports shrinking a step further ('smaller') or chaining momentum ('next').
 */
export async function generateAtomicStep(
  userPrompt: string,
  options: StepGenerationOptions = {}
): Promise<{ step: string; source: 'gemini' | 'proxy' | 'offline_heuristic' }> {
  const cleanPrompt = userPrompt.trim();
  const mode = options.mode ?? 'initial';
  const previousStep = options.previousStep?.trim();
  const profileContext = options.frictionProfile ? ` User profile: ${options.frictionProfile}.` : '';
  const deviceContext =
    options.workContext === 'mobile'
      ? ' Device context: mobile-only user (suggest phone or physical steps, never laptop/mouse).'
      : options.workContext === 'laptop'
      ? ' Device context: laptop/desktop user.'
      : options.workContext === 'hybrid'
      ? ' Device context: uses both phone and laptop.'
      : '';
  const notesContext =
    options.customNotes && options.customNotes.length > 0
      ? ` User self-described context: ${options.customNotes.join('; ')}.`
      : '';

  const userMessage =
    mode === 'smaller' && previousStep
      ? `Task I am avoiding: "${cleanPrompt}". The step "${previousStep}" still feels too big. Give an even tinier 5-second physical micro-step.${profileContext}${deviceContext}${notesContext}`
      : mode === 'next' && previousStep
      ? `Task I am working on: "${cleanPrompt}". I just finished: "${previousStep}". Give the single next 2-minute physical micro-step.${profileContext}${deviceContext}${notesContext}`
      : `Task I am avoiding: "${cleanPrompt}".${profileContext}${deviceContext}${notesContext}`;

  // 1. Check Cloudflare Worker proxy
  const proxyUrl = await getBackendUrl();
  if (proxyUrl) {
    try {
      const response = await axios.post(
        proxyUrl,
        {
          prompt: userMessage,
          mode,
          freezeLevel: options.freezeLevel ?? 'stuck',
        },
        { timeout: 8000 }
      );
      if (response.data && response.data.step) {
        return { step: response.data.step.trim(), source: 'proxy' };
      }
    } catch (proxyErr) {
      console.warn('[Gemini Service] Proxy failed, falling back:', proxyErr);
    }
  }

  // 2. Robust Offline Heuristics Engine (<12 words, instant)
  return {
    step: getOfflineAtomicStep(cleanPrompt, mode, options.workContext, previousStep),
    source: 'offline_heuristic',
  };
}

/**
 * Generates a 3-step interactive micro-checklist for Instant Micro-Steps mode.
 */
export async function generateMicroChecklist(
  userPrompt: string,
  options: StepGenerationOptions = {}
): Promise<{ steps: string[]; source: 'gemini' | 'proxy' | 'offline_heuristic' }> {
  const cleanPrompt = userPrompt.trim();
  const deviceContext =
    options.workContext === 'mobile'
      ? ' User is on mobile-only (phone/physical steps only, no laptop/mouse).'
      : options.workContext === 'laptop'
      ? ' User is on laptop/desktop.'
      : '';
  const notesContext =
    options.customNotes && options.customNotes.length > 0
      ? ` User self-described context: ${options.customNotes.join('; ')}.`
      : '';

  // 1. Check Cloudflare Worker proxy (returns 3 steps if supported, or 1 step + splits)
  const proxyUrl = await getBackendUrl();
  if (proxyUrl) {
    try {
      const response = await axios.post(
        proxyUrl,
        {
          prompt: `Break this task into 3 tiny numbered physical steps (1., 2., 3.) under 10 words each: "${cleanPrompt}".${deviceContext}${notesContext}`,
          mode: 'checklist',
          freezeLevel: options.freezeLevel ?? 'stuck',
        },
        { timeout: 8000 }
      );
      if (response.data?.steps && Array.isArray(response.data.steps) && response.data.steps.length >= 2) {
        return { steps: response.data.steps.slice(0, 3), source: 'proxy' };
      }
      if (response.data?.step && typeof response.data.step === 'string') {
        const parsed = response.data.step
          .split(/\r?\n/)
          .map((l: string) => l.replace(/^\s*\d+[\.\)]\s*/, '').replace(/^[-*]\s*/, '').trim())
          .filter((l: string) => l.length > 0)
          .slice(0, 3);
        if (parsed.length >= 2) {
          return { steps: parsed, source: 'proxy' };
        }
      }
    } catch (proxyErr) {
      console.warn('[Gemini Service] Checklist proxy notice:', proxyErr);
    }
  }

  // Offline smart 3-step fallback
  return {
    steps: getOfflineChecklist(cleanPrompt, options.workContext),
    source: 'offline_heuristic',
  };
}

/**
 * Transcribes a short recorded voice dump into a clean task prompt via the Worker proxy.
 */
export async function transcribeVoicePrompt(
  audioBase64: string,
  mimeType = 'audio/mp4'
): Promise<string | null> {
  const proxyUrl = await getBackendUrl();
  if (!proxyUrl || !audioBase64) return null;
  try {
    const response = await axios.post(
      proxyUrl,
      { mode: 'transcribe', audioBase64, mimeType },
      { timeout: 10000 }
    );
    const text = response.data?.transcript;
    return typeof text === 'string' && text.trim().length > 0 ? text.trim() : null;
  } catch (err) {
    console.warn('[Gemini Service] Voice transcription failed:', err);
    return null;
  }
}
