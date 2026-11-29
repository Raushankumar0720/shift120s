// src/components/BreathCircle.tsx
import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Dimensions, AccessibilityInfo } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { BreathStyle } from '@/services/subscriptionService';
import { aiVoiceService } from '@/services/voiceService';
import { useTheme } from '@/theme/ThemeContext';

const { width } = Dimensions.get('window');
const CIRCLE_SIZE = width * 0.68;

export interface BreathCircleProps {
  onComplete: () => void;
  breathStyle?: BreathStyle;
}

export type SighPhase =
  | 'INHALE_1'   // 2.5s deep inhale through nose
  | 'INHALE_2'   // 1.0s sharp top-up inhale
  | 'EXHALE'     // 6.0s long smooth sigh out
  | 'GROUNDED';  // 1.5s completion transition

export const BreathCircle: React.FC<BreathCircleProps> = ({ onComplete, breathStyle = 'sigh' }) => {
  const { theme } = useTheme();
  const [phaseText, setPhaseText] = useState('Deep inhale through your nose');
  const [subText, setSubText] = useState('Cycle 1 of 2');
  const [phaseSeconds, setPhaseSeconds] = useState<number>(3);
  const [reduceMotion, setReduceMotion] = useState(false);
  const scale = useSharedValue(0.45);
  const opacity = useSharedValue(0.7);
  const glow = useSharedValue(0.3);
  const isCancelledRef = useRef(false);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        setReduceMotion(enabled);
        if (enabled) scale.value = 0.78;
      })
      .catch(() => {});
  }, [scale]);

  const animatePhase = (targetScale: number, targetOpacity: number, targetGlow: number, duration: number, easing: any) => {
    if (reduceMotion) {
      opacity.value = withTiming(targetOpacity, { duration });
      glow.value = withTiming(targetGlow, { duration });
    } else {
      scale.value = withTiming(targetScale, { duration, easing });
      opacity.value = withTiming(targetOpacity, { duration });
      glow.value = withTiming(targetGlow, { duration });
    }
  };

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      if (!isCancelledRef.current) fn();
    }, ms);
    timeoutsRef.current.push(id);
    return id;
  };

  const safeHaptic = (style: 'light' | 'medium' | 'success') => {
    try {
      if (style === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (style === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (style === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // safe fallback on platforms without haptic engine
    }
  };

  // Live 1-second phase countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setPhaseSeconds((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    isCancelledRef.current = false;
    timeoutsRef.current = [];

    const finishTransition = () => {
      if (isCancelledRef.current) return;
      setPhaseText('You are grounded and ready.');
      setSubText('Opening your micro-step...');
      setPhaseSeconds(1);
      safeHaptic('success');
      aiVoiceService.speakPhrase('Grounded and ready.');
      scheduleTimeout(() => {
        onComplete();
      }, 1500);
    };

    if (breathStyle === 'energize') {
      // Alertness Reset: 2 calm cycles of 9.5s (3.5s inhale + 2s hold + 4s exhale)
      const runEnergizeCycle = (cycleNum: number, onDone: () => void) => {
        if (isCancelledRef.current) return;
        setPhaseText('Deep inhale + lift your posture');
        setSubText(`Alertness Cycle ${cycleNum} of 2`);
        setPhaseSeconds(4);
        safeHaptic('medium');
        aiVoiceService.speakPhrase('Deep inhale, lift your posture.');
        scale.value = reduceMotion ? 0.78 : scale.value;
        animatePhase(1.0, 0.95, 0.95, 3500, Easing.out(Easing.quad));

        scheduleTimeout(() => {
          setPhaseText('Hold & roll shoulders back');
          setPhaseSeconds(2);
          safeHaptic('light');
        }, 3500);

        scheduleTimeout(() => {
          setPhaseText('Slow, energizing exhale');
          setPhaseSeconds(4);
          safeHaptic('success');
          aiVoiceService.speakPhrase('Exhale.');
          animatePhase(0.48, 0.5, 0.35, 4000, Easing.inOut(Easing.quad));
        }, 5500);

        scheduleTimeout(onDone, 9500);
      };

      runEnergizeCycle(1, () => runEnergizeCycle(2, finishTransition));
    } else if (breathStyle === 'grounding') {
      // Box Grounding: 2 steady cycles of 4-2-4-2 (12s each = 24s)
      const runBoxCycle = (cycleNum: number, onDone: () => void) => {
        if (isCancelledRef.current) return;
        setPhaseText('Inhale slowly — plant both feet');
        setSubText(`Grounding Cycle ${cycleNum} of 2`);
        setPhaseSeconds(4);
        safeHaptic('light');
        aiVoiceService.speakPhrase('Inhale slowly.');
        animatePhase(1.0, 0.95, 0.9, 4000, Easing.out(Easing.quad));

        scheduleTimeout(() => {
          setPhaseText('Hold steady');
          setPhaseSeconds(2);
          safeHaptic('medium');
        }, 4000);

        scheduleTimeout(() => {
          setPhaseText('Slow exhale — drop shoulders');
          setPhaseSeconds(4);
          safeHaptic('success');
          aiVoiceService.speakPhrase('Slow exhale.');
          animatePhase(0.45, 0.5, 0.3, 4000, Easing.inOut(Easing.quad));
        }, 6000);

        scheduleTimeout(() => {
          setPhaseText('Rest empty — feel grounded');
          setPhaseSeconds(2);
          safeHaptic('light');
        }, 10000);

        scheduleTimeout(onDone, 12000);
      };

      runBoxCycle(1, () => runBoxCycle(2, finishTransition));
    } else {
      // Default: Double Physiological Sigh (2 calm cycles of 11s = 22s)
      const runCycle = (cycleNum: number, onCycleDone: () => void) => {
        if (isCancelledRef.current) return;

        setPhaseText('Deep inhale through nose');
        setSubText(`Cycle ${cycleNum} of 2`);
        setPhaseSeconds(3);
        safeHaptic('light');
        aiVoiceService.speakPhrase('Deep inhale through your nose.');
        animatePhase(0.84, 0.9, 0.6, 3000, Easing.out(Easing.quad));

        scheduleTimeout(() => {
          setPhaseText('Sharp top-up inhale');
          setPhaseSeconds(2);
          safeHaptic('medium');
          aiVoiceService.speakPhrase('Top up.');
          animatePhase(1.0, 1.0, 1.0, 1500, Easing.out(Easing.cubic));
        }, 3000);

        scheduleTimeout(() => {
          setPhaseText('Long, slow exhale through mouth...');
          setPhaseSeconds(7);
          safeHaptic('success');
          aiVoiceService.speakPhrase('Long, slow exhale.');
          animatePhase(0.45, 0.55, 0.3, 6500, Easing.inOut(Easing.quad));
        }, 4500);

        scheduleTimeout(onCycleDone, 11000);
      };

      runCycle(1, () => {
        runCycle(2, finishTransition);
      });
    }

    return () => {
      isCancelledRef.current = true;
      timeoutsRef.current.forEach(clearTimeout);
      timeoutsRef.current = [];
      aiVoiceService.stop();
    };
  }, [onComplete, breathStyle]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value * 1.25 }],
    opacity: glow.value * 0.4,
  }));

  return (
    <View style={styles.wrapper}>
      {/* Dynamic Instruction Labels */}
      <View style={styles.textContainer}>
        <Text style={[styles.phaseTitle, { color: theme.textPrimary }]}>{phaseText}</Text>
        <Text style={[styles.cycleLabel, { color: theme.accent }]}>{subText}</Text>
      </View>

      {/* Somatic Breathing Circle with Subtle Ambient Halo */}
      <View style={styles.circleContainer}>
        <Animated.View
          style={[styles.halo, { backgroundColor: theme.accent }, haloStyle]}
        />
        <Animated.View
          style={[
            styles.circle,
            { backgroundColor: theme.surfaceSoft, borderColor: theme.accent, shadowColor: theme.accent },
            animatedStyle,
          ]}
        >
          <View style={[styles.innerCore, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.phaseSecondsText, { color: theme.textPrimary }]}>
              {phaseSeconds}s
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  textContainer: {
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
    paddingHorizontal: 20,
  },
  phaseTitle: {
    color: '#F9FAFB',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  cycleLabel: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  circleContainer: {
    width: CIRCLE_SIZE * 1.3,
    height: CIRCLE_SIZE * 1.3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  halo: {
    position: 'absolute',
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    backgroundColor: '#2DD4BF',
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    backgroundColor: '#1E293B',
    borderWidth: 3,
    borderColor: '#2DD4BF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 10,
  },
  innerCore: {
    width: CIRCLE_SIZE * 0.4,
    height: CIRCLE_SIZE * 0.4,
    borderRadius: (CIRCLE_SIZE * 0.4) / 2,
    backgroundColor: 'rgba(45, 212, 191, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  phaseSecondsText: {
    color: '#F9FAFB',
    fontFamily: 'Lexend_300Light',
    fontSize: 22,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
  },
});
