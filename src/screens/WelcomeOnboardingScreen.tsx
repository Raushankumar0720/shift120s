// src/screens/WelcomeOnboardingScreen.tsx
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { CrisisSupportModal } from '@/components/CrisisSupportModal';
import { useTheme } from '@/theme/ThemeContext';

const { width } = Dimensions.get('window');

interface Slide {
  eyebrow: string;
  iconName: keyof typeof Ionicons.glyphMap;
  headline: string;
  body: string;
  showHelpline?: boolean;
}

const SLIDES: Slide[] = [
  {
    eyebrow: '01 • Why you freeze',
    iconName: 'pulse-outline',
    headline: 'You’re not lazy — your brain is overloaded.',
    body: 'When a task feels too big or vague, your mind hits pause. Forcing willpower only creates more friction.',
  },
  {
    eyebrow: '02 • How Shift works',
    iconName: 'timer-outline',
    headline: '120 seconds: breathe, shrink the task, start.',
    body: 'Take a calm breathing reset, let AI shrink your task into one tiny physical step, and start with gentle focus audio.',
  },
  {
    eyebrow: '03 • Built for trust',
    iconName: 'shield-checkmark-outline',
    headline: 'Private, no account, not medical.',
    body: 'Your tasks and history stay on your phone. Shift is a wellness and productivity tool, not a medical device or therapy.',
    showHelpline: true,
  },
];

export default function WelcomeOnboardingScreen() {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showCrisisModal, setShowCrisisModal] = useState(false);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / width);
    if (idx !== activeIndex && idx >= 0 && idx < SLIDES.length) {
      setActiveIndex(idx);
    }
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      const nextIdx = activeIndex + 1;
      scrollRef.current?.scrollTo({ x: nextIdx * width, animated: true });
      setActiveIndex(nextIdx);
    } else {
      navigation.replace('OnboardingQuiz');
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      <View style={styles.topRow}>
        <Text style={[styles.brandMark, { color: theme.accent }]}>Shift</Text>
        <TouchableOpacity
          style={styles.skipBtn}
          onPress={() => navigation.replace('OnboardingQuiz')}
        >
          <Text style={[styles.skipText, { color: theme.textMuted }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        scrollEventThrottle={16}
      >
        {SLIDES.map((slide, idx) => (
          <View key={idx} style={styles.slide}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Ionicons name={slide.iconName} size={34} color={theme.accent} />
            </View>
            <View
              style={[
                styles.eyebrowPill,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
              ]}
            >
              <Text style={[styles.eyebrowText, { color: theme.accent }]}>{slide.eyebrow}</Text>
            </View>
            <Text style={[styles.headline, { color: theme.textPrimary }]}>{slide.headline}</Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>{slide.body}</Text>

            {slide.showHelpline && (
              <TouchableOpacity
                style={[
                  styles.helplineBtn,
                  { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder },
                ]}
                onPress={() => setShowCrisisModal(true)}
              >
                <Ionicons name="heart-outline" size={16} color={theme.secondaryAccent} />
                <Text style={[styles.helplineBtnText, { color: theme.secondaryAccent }]}>
                  24/7 Crisis Helplines (Always Free)
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {SLIDES.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                { backgroundColor: theme.border },
                activeIndex === idx && [styles.dotActive, { backgroundColor: theme.accent }],
              ]}
            />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.ctaBtn, { backgroundColor: theme.accent }]}
          onPress={handleNext}
          activeOpacity={0.88}
        >
          <Text style={[styles.ctaText, { color: theme.accentText }]}>
            {activeIndex === SLIDES.length - 1 ? 'Personalize my setup ➔' : 'Next ➔'}
          </Text>
        </TouchableOpacity>
      </View>

      <CrisisSupportModal
        visible={showCrisisModal}
        onClose={() => setShowCrisisModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  brandMark: {
    fontFamily: 'Lexend_700Bold',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 1,
  },
  skipBtn: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  slide: {
    width,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  iconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(45, 212, 191, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  eyebrowPill: {
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.3)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 16,
  },
  eyebrowText: {
    color: '#2DD4BF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  headline: {
    color: '#F9FAFB',
    fontFamily: 'Lexend_700Bold',
    fontSize: 27,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 36,
    marginBottom: 14,
  },
  body: {
    color: '#9CA3AF',
    fontFamily: 'Lexend_400Regular',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 23,
    maxWidth: 320,
  },
  helplineBtn: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(99, 102, 241, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.4)',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  helplineBtnText: {
    color: '#A5B4FC',
    fontSize: 13,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    gap: 18,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1E2536',
  },
  dotActive: {
    width: 24,
    backgroundColor: '#2DD4BF',
  },
  ctaBtn: {
    minHeight: 52,
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
