// src/components/AnimatedSplashOverlay.tsx
// Calm 2.1s launch choreography ("Scattered to Settled") in 60fps via Reanimated.

import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeContext';

export interface AnimatedSplashOverlayProps {
  onFinish: () => void;
}

const APP_ICON = require('../../assets/icon.png');

export const AnimatedSplashOverlay: React.FC<AnimatedSplashOverlayProps> = ({ onFinish }) => {
  const { theme } = useTheme();
  const { width, height } = useWindowDimensions();
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const finishOnce = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishRef.current();
  };

  const offsetX = Math.max(width * 0.46, 150);
  const offsetY = Math.max(height * 0.42, 260);
  const paintTargetScale = Math.ceil(Math.hypot(width, height) / 96) * 1.2;

  // Bottom-left orb (Sage)
  const leftOrbX = useSharedValue(-offsetX);
  const leftOrbY = useSharedValue(offsetY);
  const leftOrbScale = useSharedValue(0.65);
  const leftOrbOpacity = useSharedValue(0);

  // Top-right orb (Dusty Lavender)
  const rightOrbX = useSharedValue(offsetX);
  const rightOrbY = useSharedValue(-offsetY);
  const rightOrbScale = useSharedValue(0.65);
  const rightOrbOpacity = useSharedValue(0);

  // Center Shift logo
  const logoScale = useSharedValue(0.72);
  const logoOpacity = useSharedValue(0);

  // Full-screen background paint bloom
  const paintScale = useSharedValue(0);
  const paintOpacity = useSharedValue(0);

  // Whole overlay fade-out
  const overlayOpacity = useSharedValue(1);

  useEffect(() => {
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;
    let isMounted = true;

    const startAnimation = async () => {
      let reduceMotion = false;
      try {
        reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
      } catch {}

      if (!isMounted) return;

      if (reduceMotion) {
        leftOrbOpacity.value = 0;
        rightOrbOpacity.value = 0;
        logoScale.value = 1;
        logoOpacity.value = withTiming(1, { duration: 200 });
        overlayOpacity.value = withDelay(
          350,
          withTiming(0, { duration: 250 }, (done) => {
            if (done) runOnJS(finishOnce)();
          })
        );
        safetyTimer = setTimeout(finishOnce, 800);
        return;
      }

      const glideEase = Easing.out(Easing.cubic);
      const mergeEase = Easing.inOut(Easing.cubic);

      // Stage 1 (0 - 820ms): Two calm orbs glide from bottom-left & top-right to center, then collapse
      leftOrbOpacity.value = withSequence(
        withTiming(0.92, { duration: 220 }),
        withDelay(580, withTiming(0, { duration: 260 }))
      );
      leftOrbX.value = withTiming(0, { duration: 820, easing: glideEase });
      leftOrbY.value = withTiming(0, { duration: 820, easing: glideEase });
      leftOrbScale.value = withSequence(
        withTiming(1, { duration: 820, easing: glideEase }),
        withTiming(0.18, { duration: 260, easing: mergeEase })
      );

      rightOrbOpacity.value = withSequence(
        withTiming(0.92, { duration: 220 }),
        withDelay(580, withTiming(0, { duration: 260 }))
      );
      rightOrbX.value = withTiming(0, { duration: 820, easing: glideEase });
      rightOrbY.value = withTiming(0, { duration: 820, easing: glideEase });
      rightOrbScale.value = withSequence(
        withTiming(1, { duration: 820, easing: glideEase }),
        withTiming(0.18, { duration: 260, easing: mergeEase })
      );

      // Stage 2 (760 - 1260ms): Center Shift logo blooms softly
      logoOpacity.value = withDelay(
        740,
        withSequence(
          withTiming(1, { duration: 320, easing: glideEase }),
          withDelay(450, withTiming(0, { duration: 280 }))
        )
      );
      logoScale.value = withDelay(
        740,
        withSequence(
          withTiming(1.05, { duration: 340, easing: glideEase }),
          withTiming(1, { duration: 180, easing: mergeEase })
        )
      );

      // Stage 3 (1220 - 1860ms): Paint the entire screen with theme.bg
      paintOpacity.value = withDelay(1200, withTiming(1, { duration: 80 }));
      paintScale.value = withDelay(
        1220,
        withTiming(paintTargetScale, { duration: 640, easing: mergeEase })
      );

      // Stage 4 (1840 - 2160ms): Cross-fade smoothly into Home / Onboarding
      overlayOpacity.value = withDelay(
        1840,
        withTiming(0, { duration: 320, easing: Easing.out(Easing.quad) }, (done) => {
          if (done) runOnJS(finishOnce)();
        })
      );

      // Hard safety fallback so splash never blocks user if animation is interrupted
      safetyTimer = setTimeout(finishOnce, 2400);
    };

    startAnimation();

    return () => {
      isMounted = false;
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, [
    leftOrbOpacity,
    leftOrbScale,
    leftOrbX,
    leftOrbY,
    logoOpacity,
    logoScale,
    overlayOpacity,
    paintOpacity,
    paintScale,
    paintTargetScale,
    rightOrbOpacity,
    rightOrbScale,
    rightOrbX,
    rightOrbY,
  ]);

  const handleSkip = () => {
    overlayOpacity.value = withTiming(0, { duration: 180 }, (done) => {
      if (done) runOnJS(finishOnce)();
    });
  };

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const leftOrbStyle = useAnimatedStyle(() => ({
    opacity: leftOrbOpacity.value,
    transform: [
      { translateX: leftOrbX.value },
      { translateY: leftOrbY.value },
      { scale: leftOrbScale.value },
    ],
  }));

  const rightOrbStyle = useAnimatedStyle(() => ({
    opacity: rightOrbOpacity.value,
    transform: [
      { translateX: rightOrbX.value },
      { translateY: rightOrbY.value },
      { scale: rightOrbScale.value },
    ],
  }));

  const paintStyle = useAnimatedStyle(() => ({
    opacity: paintOpacity.value,
    transform: [{ scale: paintScale.value }],
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: theme.bg },
        overlayStyle,
      ]}
      pointerEvents="auto"
    >
      <Pressable
        style={styles.pressArea}
        onPress={handleSkip}
        accessibilityLabel="Skip intro animation"
      >
        {/* Bottom-left Sage orb */}
        <Animated.View
          style={[
            styles.orb,
            { backgroundColor: theme.accent },
            leftOrbStyle,
          ]}
        />

        {/* Top-right Dusty Lavender orb */}
        <Animated.View
          style={[
            styles.orb,
            { backgroundColor: theme.secondaryAccent },
            rightOrbStyle,
          ]}
        />

        {/* Full-screen radial paint wash */}
        <Animated.View
          style={[
            styles.paintCircle,
            { backgroundColor: theme.bg },
            paintStyle,
          ]}
        />

        {/* Center Shift Logo */}
        <Animated.View style={[styles.logoWrap, logoStyle]}>
          <View
            style={[
              styles.logoFrame,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Image source={APP_ICON} style={styles.logoImage} resizeMode="cover" />
          </View>
          <Text style={[styles.wordmark, { color: theme.textPrimary }]}>shift</Text>
          <Text style={[styles.tagline, { color: theme.textMuted }]}>one tiny step</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    elevation: 9999,
  },
  pressArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  paintCircle: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoFrame: {
    width: 84,
    height: 84,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 14,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  wordmark: {
    fontSize: 26,
    fontFamily: 'Lexend_600SemiBold',
    letterSpacing: 1.5,
  },
  tagline: {
    fontSize: 13,
    fontFamily: 'Lexend_400Regular',
    marginTop: 4,
  },
});
