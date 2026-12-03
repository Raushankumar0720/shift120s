// src/components/ScalePressable.tsx
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ScalePressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  children: React.ReactNode;
}

/**
 * Quiet, classic tactile press-in spring for primary Shift CTAs.
 * Respects OS Reduce Motion settings.
 */
export const ScalePressable: React.FC<ScalePressableProps> = ({
  style,
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  children,
  disabled,
  ...rest
}) => {
  const [reduceMotion, setReduceMotion] = useState(false);
  const scale = useSharedValue(1);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setReduceMotion(enabled))
      .catch(() => {});
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      style={[style, animStyle]}
      onPressIn={(e) => {
        if (!reduceMotion && !disabled) {
          scale.value = withSpring(scaleTo, { damping: 18, stiffness: 320 });
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduceMotion) {
          scale.value = withSpring(1, { damping: 18, stiffness: 320 });
        }
        onPressOut?.(e);
      }}
    >
      {children}
    </AnimatedPressable>
  );
};
