// src/components/AudioAnchor.tsx
import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, AppState, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { aiVoiceService, DEFAULT_ANCHOR_VOICE_SCRIPT } from '@/services/voiceService';
import { ScalePressable } from '@/components/ScalePressable';
import { useTheme } from '@/theme/ThemeContext';

const SOUNDSCAPE_KEY = '@shift_preferred_soundscape';
export type SoundscapeId = '40hz' | 'brown' | 'rain';

const SOUNDSCAPES: Record<
  SoundscapeId,
  { label: string; short: string; icon: keyof typeof Ionicons.glyphMap; asset: any }
> = {
  '40hz': {
    label: 'Optional 40Hz Focus Sound (Headphones)',
    short: '40Hz',
    icon: 'headset-outline',
    asset: require('../../assets/binaural-40hz.wav'),
  },
  brown: {
    label: 'Warm Brown Noise',
    short: 'Brown',
    icon: 'cloudy-outline',
    asset: require('../../assets/brown-noise.wav'),
  },
  rain: {
    label: 'Soft Rain',
    short: 'Rain',
    icon: 'rainy-outline',
    asset: require('../../assets/soft-rain.wav'),
  },
};

// Safe import of expo-audio for SDK 58
let useAudioPlayerHook: any = null;
let setAudioModeAsyncFn: any = null;
try {
  const expoAudio = require('expo-audio');
  useAudioPlayerHook = expoAudio.useAudioPlayer;
  setAudioModeAsyncFn = expoAudio.setAudioModeAsync;
} catch (e) {
  console.warn('[AudioAnchor] expo-audio not available, using timer mode:', e);
}

export interface AudioAnchorProps {
  onFinish: () => void;
  onShrinkSmaller?: () => void;
  onNextStep?: () => void;
  onPark?: () => void;
  updatingMode?: 'smaller' | 'next' | null;
  microStep?: string | null;
  lockInMode?: boolean;
  taskPrompt?: string;
  durationSeconds?: number;
  isFlowMode?: boolean;
  countUpMode?: boolean;
  chainCount?: number;
}

export const AudioAnchor: React.FC<AudioAnchorProps> = ({
  onFinish,
  onShrinkSmaller,
  onNextStep,
  onPark,
  updatingMode = null,
  microStep,
  lockInMode = false,
  taskPrompt,
  durationSeconds = 100,
  isFlowMode = false,
  countUpMode = true,
  chainCount = 0,
}) => {
  const { theme } = useTheme();
  const isCountUp = countUpMode && !isFlowMode;
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const endTimeRef = useRef<number>(Date.now() + durationSeconds * 1000);
  const hasFinishedRef = useRef(false);

  const [isVoiceEnabled, setIsVoiceEnabled] = useState(false);
  const isVoiceEnabledRef = useRef(false);
  isVoiceEnabledRef.current = isVoiceEnabled;
  const [isAudioHumEnabled, setIsAudioHumEnabled] = useState(true);
  const isAudioHumEnabledRef = useRef(true);
  isAudioHumEnabledRef.current = isAudioHumEnabled;
  const [soundscape, setSoundscape] = useState<SoundscapeId>('rain');
  const [showAudioDrawer, setShowAudioDrawer] = useState(false);
  const [tabOutCount, setTabOutCount] = useState(0);
  const spokenCuesRef = useRef<Set<number>>(new Set());
  const appStateRef = useRef(AppState.currentState);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    startTimeRef.current = Date.now();
    endTimeRef.current = Date.now() + durationSeconds * 1000;
    hasFinishedRef.current = false;
    spokenCuesRef.current.clear();
    setElapsedSeconds(0);
    setSecondsLeft(durationSeconds);
  }, [durationSeconds, isFlowMode, isCountUp]);

  const safeHaptic = (type: 'light' | 'success') => {
    try {
      if (type === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (type === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // safe ignore on platforms without haptic engine
    }
  };

  // Use expo-audio player hook if available in this runtime
  let player: any = null;
  if (typeof useAudioPlayerHook === 'function') {
    try {
      player = useAudioPlayerHook(SOUNDSCAPES[soundscape].asset);
    } catch (err) {
      console.warn('[AudioAnchor] Error initializing audio player hook:', err);
    }
  }

  useEffect(() => {
    AsyncStorage.getItem(SOUNDSCAPE_KEY).then((saved) => {
      if (saved === '40hz' || saved === 'brown' || saved === 'rain') {
        setSoundscape(saved);
      }
    }).catch(() => {});
  }, []);

  const handleSelectSoundscape = (id: SoundscapeId) => {
    setSoundscape(id);
    AsyncStorage.setItem(SOUNDSCAPE_KEY, id).catch(() => {});
    if (player && typeof player.replace === 'function') {
      try {
        player.replace(SOUNDSCAPES[id].asset);
        if (isAudioHumEnabled) {
          player.play();
        }
      } catch (e) {
        console.warn('[AudioAnchor] Error switching soundscape:', e);
      }
    }
  };

  // Configure background audio mode and loop 40Hz binaural hum
  useEffect(() => {
    // Enable background audio playback & silent-mode bypass
    if (typeof setAudioModeAsyncFn === 'function') {
      try {
        setAudioModeAsyncFn({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
        }).catch(() => {});
      } catch (err) {
        console.warn('[AudioAnchor] setAudioMode notice:', err);
      }
    }

    if (player) {
      try {
        player.loop = true;
        player.volume = 0.45;
        if (isAudioHumEnabledRef.current) {
          player.play();
        }
      } catch (err) {
        console.warn('[AudioAnchor] Error playing binaural audio:', err);
      }
    }

    aiVoiceService.setDuckListener((ducked) => {
      if (player) {
        try {
          player.volume = ducked ? 0.12 : 0.45;
        } catch {}
      }
    });

    return () => {
      aiVoiceService.setDuckListener(null);
      aiVoiceService.stop();
      if (player) {
        try {
          player.pause();
        } catch {
          // safe ignore
        }
      }
    };
  }, [player]);

  // Timer, Somatic Haptic Grounding & AI Voice Cue Dispatcher (wall-clock accurate across screen lock)
  useEffect(() => {
    const syncRemaining = () => {
      if (isCountUp) {
        const elapsed = Math.max(0, Math.floor((Date.now() - startTimeRef.current) / 1000));
        setElapsedSeconds(elapsed);
        return elapsed;
      }
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0 && !hasFinishedRef.current) {
        hasFinishedRef.current = true;
        aiVoiceService.stop();
        safeHaptic('success');
        if (player) {
          try {
            player.pause();
          } catch {}
        }
        onFinishRef.current();
      }
      return remaining;
    };

    const timer = setInterval(() => {
      const nextVal = syncRemaining();
      if (!isCountUp && nextVal <= 0) {
        clearInterval(timer);
        return;
      }

      if (isCountUp) {
        return;
      }

      const nextSecond = nextVal;
      const elapsed = durationSeconds - nextSecond;

      if (isFlowMode) {
        // Gentle 5-minute check-in ping in Stay-in-Flow sprint mode
        if (elapsed > 0 && elapsed % 300 === 0 && nextSecond > 10) {
          safeHaptic('light');
          if (isVoiceEnabledRef.current) {
            aiVoiceService.speakPhrase(
              'Gentle five minute check-in... Keep going at your own pace, or stop whenever you are ready.'
            );
          }
        }
      } else {
        // Gentle somatic haptic pulse every 25s to keep nervous system anchored
        if (nextSecond === 75 || nextSecond === 50 || nextSecond === 25) {
          safeHaptic('light');
        }

        // Scheduled AI voice cues (98s, 75s, 45s, 15s, 2s)
        if (isVoiceEnabledRef.current) {
          const cue = DEFAULT_ANCHOR_VOICE_SCRIPT.find(
            (c) =>
              nextSecond <= c.atSecond &&
              nextSecond > c.atSecond - 3 &&
              !spokenCuesRef.current.has(c.atSecond)
          );
          if (cue) {
            spokenCuesRef.current.add(cue.atSecond);
            aiVoiceService.speakPhrase(cue.phrase);
          }
        }
      }
    }, 1000);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncRemaining();
      }
    });

    return () => {
      clearInterval(timer);
      appStateSub.remove();
    };
  }, [player, durationSeconds, isFlowMode, isCountUp]);

  // Lock-In Mode: detect tab-outs via AppState & fire local anti-snooze notification
  useEffect(() => {
    if (!lockInMode) return;

    Notifications.requestPermissionsAsync().catch(() => {});

    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        appStateRef.current === 'active' &&
        (nextState === 'background' || nextState === 'inactive')
      ) {
        setTabOutCount((c) => c + 1);
        Notifications.scheduleNotificationAsync({
          content: {
            title: '🔒 Lock-In Mode: Come back for 30s',
            body: microStep
              ? `Just one step: "${microStep}"`
              : 'You tabbed out mid-rescue. Return and finish your micro-step.',
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 4,
          },
        }).catch(() => {});
      }
      appStateRef.current = nextState;
    });

    return () => {
      sub.remove();
    };
  }, [lockInMode, microStep]);

  const handleTextAccountabilityFriend = () => {
    const taskLabel = taskPrompt?.trim() || microStep || 'my current task';
    const message = encodeURIComponent(
      `I'm stuck in an avoidance loop on "${taskLabel}" — call or text me for 60 seconds to snap me out of it!`
    );
    Linking.openURL(`whatsapp://send?text=${message}`).catch(() => {
      Linking.openURL(`sms:?body=${message}`).catch(() => {
        Alert.alert('Share Unavailable', 'Could not open WhatsApp or SMS on this device.');
      });
    });
  };

  const spokenStepRef = useRef<string | null>(null);

  // Speak the actual micro-step whenever AudioAnchor starts or microStep updates (Shrink / Next)
  useEffect(() => {
    if (!isVoiceEnabled || !microStep) return;
    if (isFlowMode) {
      if (spokenStepRef.current === null) {
        spokenStepRef.current = microStep;
        aiVoiceService.speakPhrase('I will keep you company in flow... Stop whenever you want.');
      }
      return;
    }
    if (spokenStepRef.current === null) {
      spokenStepRef.current = microStep;
      aiVoiceService.speakStep(microStep, 'Drop your shoulders. Your one step right now is:');
    } else if (spokenStepRef.current !== microStep) {
      spokenStepRef.current = microStep;
      aiVoiceService.speakStep(microStep, 'New step:');
    }
  }, [microStep, isVoiceEnabled, isFlowMode]);

  const toggleVoice = () => {
    if (isVoiceEnabled) {
      aiVoiceService.stop();
      setIsVoiceEnabled(false);
    } else {
      setIsVoiceEnabled(true);
      aiVoiceService.speakPhrase('AI voice enabled. Focus on this single step.');
    }
  };

  const toggleBinauralHum = () => {
    if (!player) {
      Alert.alert(
        'Audio Unavailable',
        '40Hz binaural playback could not initialize in this runtime. Timer and AI voice guidance remain active.'
      );
      return;
    }
    try {
      if (isAudioHumEnabled) {
        player.pause();
        setIsAudioHumEnabled(false);
      } else {
        player.play();
        setIsAudioHumEnabled(true);
      }
    } catch (e) {
      console.warn('[AudioAnchor] Error toggling sound:', e);
    }
  };

  const handleSkip = () => {
    aiVoiceService.stop();
    safeHaptic('success');
    if (player) {
      try {
        player.pause();
      } catch {}
    }
    onFinish();
  };

  const progressPercent = Math.round(((durationSeconds - secondsLeft) / durationSeconds) * 100);
  const formattedTime = isCountUp
    ? `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`
    : isFlowMode
    ? `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
    : `${secondsLeft}s`;

  return (
    <View style={styles.container}>
      {/* Quiet Count-Up / Flow Indicator (Never a stressful cage) */}
      {isCountUp ? (
        <View style={[styles.countUpPill, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="time-outline" size={14} color={theme.accent} />
          <Text style={[styles.countUpText, { color: theme.textPrimary }]}>{formattedTime}</Text>
          <Text style={[styles.countUpDivider, { color: theme.border }]}>•</Text>
          <Text style={[styles.countUpHint, { color: theme.textMuted }]}>
            {chainCount > 0 ? `${chainCount} step${chainCount === 1 ? '' : 's'} chained` : 'In motion'}
          </Text>
        </View>
      ) : (
        <>
          <View style={[styles.timerCircle, { backgroundColor: theme.surface, borderColor: theme.accentBorder, shadowColor: theme.accent }]}>
            <Text style={[styles.timerNumber, { color: theme.textPrimary, opacity: 0.72 }]}>{formattedTime}</Text>
            <Text style={[styles.timerLabel, { color: theme.accent }]}>{isFlowMode ? 'Gentle flow' : 'Anchor'}</Text>
          </View>
          <View style={[styles.progressBarBackground, { backgroundColor: theme.surfaceSoft }]}>
            <View style={[styles.progressBarFill, { backgroundColor: theme.accent, width: `${progressPercent}%` }]} />
          </View>
        </>
      )}

      {/* Momentum Chain Dots */}
      {isCountUp && (
        <View style={styles.chainDotsRow}>
          {[0, 1, 2, 3, 4].map((idx) => {
            const filled = idx < chainCount;
            return (
              <View
                key={idx}
                style={[
                  styles.chainDot,
                  { backgroundColor: filled ? theme.accent : theme.surfaceSoft, borderColor: filled ? theme.accent : theme.border },
                ]}
              />
            );
          })}
        </View>
      )}

      {lockInMode && (
        <View style={[styles.lockInBanner, { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder }]}>
          <Ionicons name="lock-closed-outline" size={12} color={theme.secondaryAccent} />
          <Text style={[styles.lockInBannerText, { color: theme.secondaryAccent }]}>
            Lock-in active {tabOutCount > 0 ? `• ${tabOutCount} tab-out${tabOutCount > 1 ? 's' : ''}` : '• Stay on task'}
          </Text>
        </View>
      )}

      {lockInMode && tabOutCount >= 2 && (
        <TouchableOpacity
          style={[styles.accountabilityBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
          onPress={handleTextAccountabilityFriend}
        >
          <Ionicons name="alert-circle-outline" size={14} color={theme.accent} />
          <Text style={[styles.accountabilityBtnText, { color: theme.accent }]}>
            Stuck in a loop? Ping a friend for 60s body-double ➔
          </Text>
        </TouchableOpacity>
      )}

      {/* Interactive Momentum Controls (Primary Focus) */}
      {(onShrinkSmaller || onNextStep) && (
        <View style={styles.momentumRow}>
          {onShrinkSmaller && (
            <ScalePressable
              style={[
                styles.momentumBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
                updatingMode !== null && styles.momentumBtnDisabled,
              ]}
              onPress={onShrinkSmaller}
              disabled={updatingMode !== null}
            >
              {updatingMode === 'smaller' ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <View style={styles.inlineIconRow}>
                  <Ionicons name="contract-outline" size={14} color={theme.textPrimary} />
                  <Text style={[styles.momentumBtnText, { color: theme.textPrimary }]}>Still stuck? Shrink</Text>
                </View>
              )}
            </ScalePressable>
          )}
          {onNextStep && (
            <ScalePressable
              style={[
                styles.momentumBtn,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                updatingMode !== null && styles.momentumBtnDisabled,
              ]}
              onPress={onNextStep}
              disabled={updatingMode !== null}
            >
              {updatingMode === 'next' ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <View style={styles.inlineIconRow}>
                  <Ionicons name="flash-outline" size={14} color={theme.accent} />
                  <Text style={[styles.momentumNextText, { color: theme.accent }]}>Done — Next step</Text>
                </View>
              )}
            </ScalePressable>
          )}
        </View>
      )}

      <ScalePressable style={[styles.skipBtn, { backgroundColor: theme.accent }]} onPress={handleSkip}>
        <Text style={[styles.skipBtnText, { color: theme.accentText }]}>
          {isFlowMode ? "I'm good — finish sprint ➔" : 'Finish & log win ➔'}
        </Text>
      </ScalePressable>

      {/* Subtle Secondary Footer (Audio Drawer Toggle + Park) */}
      <View style={styles.quietFooterRow}>
        <TouchableOpacity
          style={[styles.audioPillBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
          onPress={() => setShowAudioDrawer((prev) => !prev)}
        >
          <Ionicons
            name={isAudioHumEnabled && player ? 'musical-notes-outline' : 'volume-mute-outline'}
            size={13}
            color={theme.textSecondary}
          />
          <Text style={[styles.audioPillText, { color: theme.textSecondary }]}>
            {isAudioHumEnabled && player ? `Audio: ${SOUNDSCAPES[soundscape].short}` : 'Audio: Off'} {showAudioDrawer ? '▴' : '▾'}
          </Text>
        </TouchableOpacity>

        {onPark && !isFlowMode && (
          <TouchableOpacity
            style={styles.parkBtn}
            onPress={() => {
              aiVoiceService.stop();
              if (player) {
                try {
                  player.pause();
                } catch {}
              }
              onPark();
            }}
          >
            <Text style={[styles.parkBtnText, { color: theme.textMuted }]}>Park for later</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Expandable Audio Controls (Hidden by Default for Zero Clutter) */}
      {showAudioDrawer && (
        <View style={[styles.audioDrawer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.soundscapeRow}>
            {(Object.keys(SOUNDSCAPES) as SoundscapeId[]).map((id) => (
              <TouchableOpacity
                key={id}
                style={[
                  styles.soundscapeChip,
                  { backgroundColor: theme.bg, borderColor: theme.border },
                  soundscape === id && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                ]}
                onPress={() => handleSelectSoundscape(id)}
              >
                <Ionicons
                  name={SOUNDSCAPES[id].icon}
                  size={14}
                  color={soundscape === id ? theme.accent : theme.textMuted}
                />
                <Text
                  style={[
                    styles.soundscapeChipText,
                    { color: theme.textSecondary },
                    soundscape === id && { color: theme.accent },
                  ]}
                >
                  {SOUNDSCAPES[id].short}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={[
                styles.controlBtn,
                isAudioHumEnabled && player
                  ? { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
                  : { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
              onPress={toggleBinauralHum}
              accessibilityLabel="Toggle Soundscape"
            >
              <View style={styles.inlineIconRow}>
                <Ionicons
                  name={isAudioHumEnabled && player ? 'volume-high-outline' : 'volume-mute-outline'}
                  size={14}
                  color={theme.textPrimary}
                />
                <Text style={[styles.controlBtnText, { color: theme.textPrimary }]}>
                  {isAudioHumEnabled && player ? 'Sound: ON' : 'Sound: OFF'}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.controlBtn,
                isVoiceEnabled
                  ? { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
                  : { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
              onPress={toggleVoice}
              accessibilityLabel="Toggle AI Voice Guide"
            >
              <View style={styles.inlineIconRow}>
                <Ionicons
                  name={isVoiceEnabled ? 'mic-outline' : 'mic-off-outline'}
                  size={14}
                  color={theme.textPrimary}
                />
                <Text style={[styles.controlBtnText, { color: theme.textPrimary }]}>
                  {isVoiceEnabled ? 'Voice: ON' : 'Voice: OFF'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 10,
  },
  countUpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 14,
  },
  countUpText: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  countUpDivider: {
    fontSize: 14,
  },
  countUpHint: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  chainDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  chainDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
  },
  parkBtn: {
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  parkBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  quietFooterRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    marginTop: 14,
  },
  audioPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  audioPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  audioDrawer: {
    width: '100%',
    marginTop: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  timerCircle: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#0F131E',
    borderWidth: 2,
    borderColor: '#2DD4BF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 8,
  },
  timerNumber: {
    color: 'rgba(249, 250, 251, 0.72)',
    fontFamily: 'Lexend_300Light',
    fontSize: 32,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
  },
  timerLabel: {
    color: 'rgba(45, 212, 191, 0.7)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 2,
  },
  progressBarBackground: {
    width: '88%',
    height: 6,
    backgroundColor: '#1E2330',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2DD4BF',
    borderRadius: 3,
  },
  guidanceText: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 10,
    textAlign: 'center',
  },
  soundscapeRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  soundscapeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: '#141722',
    borderWidth: 1,
    borderColor: '#262E3D',
  },
  inlineIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  soundscapeChipActive: {
    backgroundColor: 'rgba(45, 212, 191, 0.14)',
    borderColor: '#2DD4BF',
  },
  soundscapeChipText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  soundscapeChipTextActive: {
    color: '#2DD4BF',
  },
  lockInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  lockInBannerText: {
    color: '#FCA5A5',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  accountabilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    width: '88%',
    marginBottom: 10,
  },
  accountabilityBtnText: {
    color: '#FCD34D',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  momentumRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
    width: '100%',
  },
  momentumBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  momentumBtnText: {
    color: '#FCD34D',
    fontSize: 12,
    fontWeight: '700',
  },
  momentumNextBtn: {
    backgroundColor: 'rgba(99, 102, 241, 0.14)',
    borderColor: 'rgba(129, 140, 248, 0.45)',
  },
  momentumNextText: {
    color: '#A5B4FC',
    fontSize: 12,
    fontWeight: '700',
  },
  momentumBtnDisabled: {
    opacity: 0.65,
  },
  controlsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 0,
  },
  controlBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  activeBtn: {
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    borderColor: '#2DD4BF',
  },
  mutedBtn: {
    backgroundColor: '#141722',
    borderColor: '#262E3D',
  },
  controlBtnText: {
    color: '#F9FAFB',
    fontSize: 12,
    fontWeight: '600',
  },
  skipBtn: {
    backgroundColor: '#2DD4BF',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 14,
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
  skipBtnText: {
    color: '#08090C',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
