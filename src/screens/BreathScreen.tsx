// src/screens/BreathScreen.tsx
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, useIsFocused } from '@react-navigation/native';
import { BreathCircle } from '@/components/BreathCircle';
import { BreathStyle, getSubscriptionState } from '@/services/subscriptionService';
import { getRecommendedBreathForTask } from '@/services/stuckQueueService';
import { trackEvent } from '@/services/analytics';
import { aiVoiceService } from '@/services/voiceService';
import { useTheme } from '@/theme/ThemeContext';

const BREATH_COPY: Record<BreathStyle, { badge: string; subtitle: string }> = {
  sigh: {
    badge: 'Step 1 of 2 • Physiological sigh',
    subtitle: 'Double physiological sigh to release chest tension & drop heart rate',
  },
  energize: {
    badge: 'Step 1 of 2 • Alertness reset',
    subtitle: 'Brisk inhale & posture lift to clear mental fog and boost energy',
  },
  grounding: {
    badge: 'Step 1 of 2 • Box grounding',
    subtitle: 'Steady 4-2-4-2 cadence to settle restless energy into focus',
  },
};

export default function BreathScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const isFocused = useIsFocused();
  const { theme } = useTheme();
  const [breathStyle, setBreathStyle] = useState<BreathStyle>('sigh');
  const [adaptiveReason, setAdaptiveReason] = useState<string | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    Promise.all([
      getSubscriptionState(),
      getRecommendedBreathForTask(route.params?.taskTitle),
    ]).then(([sub, rec]) => {
      if (rec) {
        setBreathStyle(rec.breathStyle);
        setAdaptiveReason(rec.reason);
      } else if (sub.breathStyle) {
        setBreathStyle(sub.breathStyle);
      }
    });

    return () => {
      aiVoiceService.stop();
      if (!completedRef.current) {
        trackEvent('rescue_abandoned', { stage: 'breath' });
      }
    };
  }, [route.params?.taskTitle]);

  const onComplete = useCallback(() => {
    completedRef.current = true;
    aiVoiceService.stop();
    trackEvent('breath_completed', { breathStyle });
    navigation.replace('Anchor', {
      entryMode: 'anchor',
      taskId: route.params?.taskId,
      taskTitle: route.params?.taskTitle,
      lastStep: route.params?.lastStep,
    });
  }, [navigation, route.params, breathStyle]);

  const copy = BREATH_COPY[breathStyle];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <Text style={[styles.stepBadge, { color: theme.accent }]}>{copy.badge}</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{copy.subtitle}</Text>
          {adaptiveReason ? (
            <View
              style={[
                styles.adaptiveBadge,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name="sparkles-outline" size={13} color={theme.accent} />
              <Text style={[styles.adaptiveBadgeText, { color: theme.accent }]}>
                {adaptiveReason}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Dynamic Sigh Engine (unmounts immediately if screen loses focus) */}
        <View style={styles.centerStage}>
          {isFocused ? <BreathCircle onComplete={onComplete} breathStyle={breathStyle} /> : null}
        </View>

        {/* Skip Action */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.skipButton}
            onPress={onComplete}
            accessibilityLabel="Skip breathing reset"
          >
            <Text style={[styles.skipButtonText, { color: theme.textMuted }]}>
              Skip directly to task ➔
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingVertical: 20,
  },
  header: {
    alignItems: 'center',
    paddingTop: 10,
  },
  stepBadge: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
  },
  adaptiveBadge: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(45, 212, 191, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.3)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  adaptiveBadgeText: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 16,
  },
  skipButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
