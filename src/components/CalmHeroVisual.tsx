// src/components/CalmHeroVisual.tsx
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeContext';

const LIGHT_HERO = require('../../assets/calm-hero-light.jpg');
const DARK_HERO = require('../../assets/calm-hero-dark.jpg');

interface CalmHeroVisualProps {
  headline?: string;
  subline?: string;
}

/**
 * CalmHeroVisual renders a serene editorial landscape with a slow,
 * organic breathing float so opening Shift feels grounding from second one.
 */
export const CalmHeroVisual: React.FC<CalmHeroVisualProps> = ({
  headline = 'Take one soft breath.',
  subline = 'You only need to start one tiny step—stop anytime after.',
}) => {
  const { theme, isDark } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  const floatY = useSharedValue(0);
  const breatheScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.35);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setReduceMotion(enabled))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (reduceMotion) return;

    floatY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        withTiming(4, { duration: 3600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    breatheScale.value = withRepeat(
      withSequence(
        withTiming(1.035, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
        withTiming(1.0, { duration: 4200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.28, { duration: 4200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [reduceMotion, floatY, breatheScale, glowOpacity]);

  const imageAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }, { scale: breatheScale.value }],
  }));

  const auraAnimStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.mediaWrap}>
        <Animated.View style={[styles.imageContainer, imageAnimStyle]}>
          <Image
            source={isDark ? DARK_HERO : LIGHT_HERO}
            style={styles.heroImage}
            resizeMode="cover"
          />
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.auraOverlay,
            { backgroundColor: theme.accentSoft },
            auraAnimStyle,
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.bottomScrim,
            { backgroundColor: isDark ? 'rgba(18, 20, 23, 0.72)' : 'rgba(255, 255, 255, 0.78)' },
          ]}
        >
          <Text style={[styles.headline, { color: theme.textPrimary }]}>{headline}</Text>
          <Text style={[styles.subline, { color: theme.textSecondary }]}>{subline}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 18,
  },
  mediaWrap: {
    width: '100%',
    height: 168,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  imageContainer: {
    position: 'absolute',
    top: -8,
    left: -8,
    right: -8,
    bottom: -8,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  auraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottomScrim: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headline: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  subline: {
    fontSize: 12.5,
    lineHeight: 17,
  },
});
