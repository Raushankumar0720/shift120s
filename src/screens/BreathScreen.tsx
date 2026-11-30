// src/screens/BreathScreen.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Dimensions, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import { generateAtomicStep } from '@/services/gemini';
import { getSubscriptionState } from '@/services/subscriptionService';
import { trackEvent } from '@/services/analytics';
import { inferTaskCategory } from '@/core/stuckQueueLogic';
import { FreezeLevel, TaskCategory } from '@/core/types';
import { useTheme } from '@/theme/ThemeContext';

const CATEGORY_BREATH_COPY: Record<TaskCategory, { initial: string; exhale: string }> = {
  comms: {
    initial: 'Soften your jaw before opening your inbox…',
    exhale: 'Drop your shoulders—one short reply is enough',
  },
  chores: {
    initial: 'Let your body settle before standing up…',
    exhale: 'Exhale tension—you only need to move 2 items',
  },
  deep_work: {
    initial: 'Clear mental noise while step one loads…',
    exhale: 'Drop your shoulders—you don’t have to finish today',
  },
  general: {
    initial: 'Shrinking your task while you breathe…',
    exhale: 'Drop your shoulders',
  },
};

const { width } = Dimensions.get('window');
const CIRCLE_SIZE = width * 0.62;

export default function BreathScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const isFocused = useIsFocused();
  const { theme } = useTheme();

  const promptText: string | undefined = route.params?.promptText || route.params?.taskTitle;
  const taskId: string | undefined = route.params?.taskId;
  const taskTitle: string | undefined = route.params?.taskTitle;
  const lastStep: string | null | undefined = route.params?.lastStep;
  const freezeLevel: FreezeLevel = route.params?.freezeLevel ?? 'stuck';

  const category: TaskCategory = promptText ? inferTaskCategory(promptText) : 'general';
  const breathCopy = CATEGORY_BREATH_COPY[category];

  const [phaseText, setPhaseText] = useState('Inhale deeply through your nose');
  const [subText, setSubText] = useState(
    promptText ? breathCopy.initial : 'One soft sigh to reset…'
  );
  const [reduceMotion, setReduceMotion] = useState(false);

  const scale = useSharedValue(0.48);
  const haloScale = useSharedValue(0.65);
  const haloOpacity = useSharedValue(0.25);
  const textOpacity = useSharedValue(1);

  const breathDoneRef = useRef(false);
  const navigatedRef = useRef(false);
  const prefetchedRef = useRef<{
    step: string;
    source: 'gemini' | 'proxy' | 'offline_heuristic';
  } | null>(null);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        setReduceMotion(enabled);
        if (enabled) scale.value = 0.78;
      })
      .catch(() => {});
  }, [scale]);

  const tryProceed = useCallback(
    (force = false) => {
      if (navigatedRef.current) return;
      if (!force && !breathDoneRef.current) return;
      if (promptText && !prefetchedRef.current && !force) return;

      navigatedRef.current = true;
      trackEvent('breath_completed', { breathStyle: 'sigh_5s' });
      navigation.replace('Anchor', {
        entryMode: 'anchor',
        taskId,
        taskTitle,
        lastStep,
        promptText,
        freezeLevel,
        prefetchedStep: prefetchedRef.current?.step,
        prefetchedSource: prefetchedRef.current?.source,
      });
    },
    [navigation, taskId, taskTitle, lastStep, promptText, freezeLevel]
  );

  // Prefetch AI step immediately in parallel with the 5.5s breath
  useEffect(() => {
    if (!promptText) return;
    let active = true;

    getSubscriptionState()
      .then((sub) =>
        generateAtomicStep(promptText, {
          mode: lastStep ? 'next' : 'initial',
          previousStep: lastStep || undefined,
          frictionProfile: sub.frictionProfile,
          workContext: sub.workContext,
          customNotes: sub.customNotes,
          freezeLevel,
        })
      )
      .then((res) => {
        if (!active) return;
        prefetchedRef.current = res;
        if (breathDoneRef.current) {
          tryProceed(false);
        }
      })
      .catch(() => {
        // Fallback will be handled on AnchorScreen if needed
        if (active && breathDoneRef.current) {
          tryProceed(true);
        }
      });

    return () => {
      active = false;
    };
  }, [promptText, lastStep, freezeLevel, tryProceed]);

  // Single 5.5-second physiological sigh (1.8s inhale -> 0.9s top-up -> 2.8s slow exhale)
  useEffect(() => {
    if (!isFocused) return;
    breathDoneRef.current = false;
    navigatedRef.current = false;
    timeoutsRef.current = [];

    const safeHaptic = (style: 'light' | 'medium' | 'success') => {
      try {
        if (style === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (style === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (style === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    };

    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timeoutsRef.current.push(id);
    };

    // 0ms: First inhale
    setPhaseText('Inhale deeply through your nose');
    safeHaptic('light');
    if (!reduceMotion) {
      scale.value = withTiming(0.86, { duration: 1800, easing: Easing.out(Easing.quad) });
      haloScale.value = withTiming(1.02, { duration: 1800, easing: Easing.out(Easing.quad) });
      haloOpacity.value = withTiming(0.55, { duration: 1800 });
    }

    // 1800ms: Sharp top-up inhale
    schedule(() => {
      if (!reduceMotion) {
        textOpacity.value = withSequence(
          withTiming(0.2, { duration: 110 }),
          withTiming(1, { duration: 240 })
        );
      }
      setPhaseText('One quick top-up sip of air');
      safeHaptic('medium');
      if (!reduceMotion) {
        scale.value = withTiming(1.0, { duration: 850, easing: Easing.out(Easing.cubic) });
        haloScale.value = withTiming(1.16, { duration: 850, easing: Easing.out(Easing.cubic) });
        haloOpacity.value = withTiming(0.75, { duration: 850 });
      }
    }, 1800);

    // 2650ms: Long soft exhale
    schedule(() => {
      if (!reduceMotion) {
        textOpacity.value = withSequence(
          withTiming(0.2, { duration: 120 }),
          withTiming(1, { duration: 260 })
        );
      }
      setPhaseText('Slow, soft exhale…');
      setSubText(breathCopy.exhale);
      safeHaptic('light');
      if (!reduceMotion) {
        scale.value = withTiming(0.52, { duration: 2800, easing: Easing.inOut(Easing.sin) });
        haloScale.value = withTiming(0.7, { duration: 2800, easing: Easing.inOut(Easing.sin) });
        haloOpacity.value = withTiming(0.22, { duration: 2800 });
      }
    }, 2650);

    // 5450ms: Breath complete -> proceed as soon as step is ready (or max 2.5s extra)
    schedule(() => {
      breathDoneRef.current = true;
      safeHaptic('success');
      if (prefetchedRef.current || !promptText) {
        tryProceed(true);
      } else {
        setPhaseText('Almost ready…');
        setSubText('Preparing your tiny first step');
        schedule(() => tryProceed(true), 2500);
      }
    }, 5450);

    return () => {
      timeoutsRef.current.forEach(clearTimeout);
      if (!navigatedRef.current) {
        trackEvent('rescue_abandoned', { stage: 'breath' });
      }
    };
  }, [isFocused, reduceMotion, scale, haloScale, haloOpacity, promptText, tryProceed, breathCopy.exhale]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: haloOpacity.value,
  }));

  const textFadeStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.topNavRow}>
            <TouchableOpacity
              style={[styles.backIconBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={() => navigation.navigate('Home')}
              accessibilityLabel="Back to home"
            >
              <Ionicons name="chevron-back" size={18} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.badge, { color: theme.accent }]}>5-SECOND BREATH BRIDGE</Text>
          {promptText ? (
            <Text style={[styles.taskPreview, { color: theme.textSecondary }]} numberOfLines={1}>
              "{promptText}"
            </Text>
          ) : null}
        </View>

        <View style={styles.centerStage}>
          <View style={styles.orbWrap}>
            <Animated.View
              style={[
                styles.halo,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                haloStyle,
              ]}
            />
            <Animated.View
              style={[
                styles.coreCircle,
                { backgroundColor: theme.accent, shadowColor: theme.accent },
                circleStyle,
              ]}
            />
          </View>
          <Animated.View style={[styles.textStage, textFadeStyle]}>
            <Text style={[styles.phaseText, { color: theme.textPrimary }]}>{phaseText}</Text>
            <Text style={[styles.subText, { color: theme.textMuted }]}>{subText}</Text>
          </Animated.View>
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => tryProceed(true)}
            accessibilityLabel="Skip straight to step"
          >
            <Text style={[styles.skipBtnText, { color: theme.textMuted }]}>Skip straight to step ➔</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    paddingTop: 4,
  },
  topNavRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 8,
  },
  backIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  taskPreview: {
    fontSize: 13.5,
    maxWidth: 280,
    textAlign: 'center',
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orbWrap: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
  },
  halo: {
    position: 'absolute',
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: 1,
  },
  coreCircle: {
    width: CIRCLE_SIZE * 0.68,
    height: CIRCLE_SIZE * 0.68,
    borderRadius: (CIRCLE_SIZE * 0.68) / 2,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 6,
  },
  textStage: {
    minHeight: 80,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 12,
  },
  phaseText: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  subText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 12,
  },
  skipBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  skipBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
