// src/services/voiceService.ts
// AI Voice Engine for Shift: Calm, soothing audio guidance during task execution.
// Uses zero-config native device TTS (expo-speech / Web speechSynthesis) with soft pacing.

import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export interface VoiceConfig {
  voiceId?: string;
  speed?: number;
  pitch?: number;
}

export interface VoiceCue {
  atSecond: number;
  phrase: string;
}

// Calibrated 100-second somatic anchor voice script (timed to maintain focus and reduce cortisol)
export const DEFAULT_ANCHOR_VOICE_SCRIPT: VoiceCue[] = [
  {
    atSecond: 98,
    phrase: "I'm right here with you. Take one soft exhale, drop your shoulders, and look at your step.",
  },
  {
    atSecond: 75,
    phrase: "Keep your attention only on this micro-step. You don't need to finish the whole project today, just this one movement.",
  },
  {
    atSecond: 45,
    phrase: "You're already past the hardest part—the friction of starting. Stay gently in the flow.",
  },
  {
    atSecond: 15,
    phrase: "Almost there. Breathe gently. Feel the momentum you just created.",
  },
  {
    atSecond: 2,
    phrase: "Time's up. Notice how you feel. You just broke the freeze.",
  },
];

class AIVoiceEngine {
  private config: VoiceConfig = {
    speed: 0.87,
    pitch: Platform.OS === 'android' ? 0.9 : 0.95,
  };
  private preferredVoiceId: string | undefined = undefined;
  private voiceLookupDone = false;
  private speechRunId = 0;
  private duckListener: ((ducked: boolean) => void) | null = null;

  public configure(config: Partial<VoiceConfig>) {
    this.config = { ...this.config, ...config };
  }

  public setDuckListener(listener: ((ducked: boolean) => void) | null) {
    this.duckListener = listener;
  }

  private setDucked(ducked: boolean) {
    try {
      this.duckListener?.(ducked);
    } catch {}
  }

  private async resolveBestVoice(): Promise<string | undefined> {
    if (this.voiceLookupDone) return this.preferredVoiceId;
    this.voiceLookupDone = true;
    try {
      const Speech = require('expo-speech');
      if (Speech && typeof Speech.getAvailableVoicesAsync === 'function') {
        const voices: Array<{ identifier: string; name?: string; language?: string; quality?: string }> =
          await Speech.getAvailableVoicesAsync();
        const enVoices = voices.filter((v) => v.language?.startsWith('en'));
        const best =
          enVoices.find(
            (v) =>
              v.quality === 'Enhanced' ||
              /natural|neural|samantha|aria|jenny|guy|google/i.test(v.name || v.identifier)
          ) || enVoices[0];
        if (best?.identifier) {
          this.preferredVoiceId = best.identifier;
        }
      }
    } catch {
      // safe fallback to default OS voice
    }
    return this.preferredVoiceId;
  }

  private splitIntoChunks(phrase: string): string[] {
    return phrase
      .split(/(?:\.\.\.|(?<=[.!?])\s+)/)
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private speakSingleChunkNative(
    Speech: any,
    chunk: string,
    voiceId?: string
  ): Promise<void> {
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      // Safety fallback in case OS TTS doesn't fire onDone
      const safetyTimer = setTimeout(done, Math.max(2500, chunk.length * 95));
      try {
        Speech.speak(chunk, {
          rate: this.config.speed || 0.87,
          pitch: this.config.pitch || (Platform.OS === 'android' ? 0.9 : 0.95),
          language: 'en-US',
          ...(voiceId ? { voice: voiceId } : {}),
          onDone: () => {
            clearTimeout(safetyTimer);
            done();
          },
          onError: () => {
            clearTimeout(safetyTimer);
            done();
          },
          onStopped: () => {
            clearTimeout(safetyTimer);
            done();
          },
        });
      } catch {
        clearTimeout(safetyTimer);
        done();
      }
    });
  }

  /**
   * Speaks the exact micro-step shown on screen with a soft haptic breath + natural pause.
   */
  public async speakStep(stepText: string, leadIn?: string): Promise<void> {
    const clean = stepText.trim();
    if (!clean) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    const phrase = leadIn ? `${leadIn}... ${clean}` : clean;
    await this.speakPhrase(phrase);
  }

  /**
   * Speaks a grounding phrase using human-paced device TTS chunks with 480ms silent pauses.
   */
  public async speakPhrase(phrase: string): Promise<void> {
    const runId = ++this.speechRunId;
    this.setDucked(true);
    try {
      const chunks = this.splitIntoChunks(phrase);
      if (chunks.length === 0) {
        this.setDucked(false);
        return;
      }

      // 1. If Web platform, use Web Speech API
      if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const voices = window.speechSynthesis.getVoices();
        const preferred = voices.find(
          (v) => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('Google UK'))
        );
        for (let i = 0; i < chunks.length; i++) {
          if (runId !== this.speechRunId) return;
          const utterance = new SpeechSynthesisUtterance(chunks[i]);
          utterance.rate = this.config.speed || 0.87;
          utterance.pitch = this.config.pitch || 0.95;
          if (preferred) utterance.voice = preferred;
          window.speechSynthesis.speak(utterance);
          if (i < chunks.length - 1) await this.delay(480);
        }
        if (runId === this.speechRunId) this.setDucked(false);
        return;
      }

      // 2. React Native / Expo: speak chunk-by-chunk with 480ms human-like pauses
      try {
        const Speech = require('expo-speech');
        if (Speech && typeof Speech.speak === 'function') {
          Speech.stop();
          const voiceId = await this.resolveBestVoice();
          for (let i = 0; i < chunks.length; i++) {
            if (runId !== this.speechRunId) return;
            await this.speakSingleChunkNative(Speech, chunks[i], voiceId);
            if (runId !== this.speechRunId) return;
            if (i < chunks.length - 1) {
              await this.delay(480);
            }
          }
          if (runId === this.speechRunId) this.setDucked(false);
          return;
        }
      } catch {
        // expo-speech not available
      }

      if (runId === this.speechRunId) this.setDucked(false);
      console.log(`[AI Voice Cue]: "${phrase}"`);
    } catch (err) {
      if (runId === this.speechRunId) this.setDucked(false);
      console.warn('[AI Voice Engine] Warning speaking phrase:', err);
    }
  }

  /**
   * Stops any currently playing speech guidance and cancels pending chunks.
   */
  public stop(): void {
    this.speechRunId++;
    this.setDucked(false);
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      try {
        const Speech = require('expo-speech');
        if (Speech && typeof Speech.stop === 'function') {
          Speech.stop();
        }
      } catch {
        // no-op
      }
    } catch (err) {
      console.warn('[AI Voice Engine] Error stopping speech:', err);
    }
  }
}

export const aiVoiceService = new AIVoiceEngine();
