import React, { useEffect, useState, useRef } from 'react';
import { View, ActivityIndicator, Linking } from 'react-native';
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Lexend_300Light,
  Lexend_400Regular,
  Lexend_600SemiBold,
  Lexend_700Bold,
} from '@expo-google-fonts/lexend';

import HomeScreen from '@/screens/HomeScreen';
import BreathScreen from '@/screens/BreathScreen';
import AnchorScreen from '@/screens/AnchorScreen';
import WelcomeOnboardingScreen from '@/screens/WelcomeOnboardingScreen';
import OnboardingQuizScreen from '@/screens/OnboardingQuizScreen';
import PaywallScreen from '@/screens/PaywallScreen';
import { AnimatedSplashOverlay } from '@/components/AnimatedSplashOverlay';
import { getSubscriptionState } from '@/services/subscriptionService';
import { FreezeLevel } from '@/core/types';
import { trackEvent } from '@/services/analytics';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

export type AnchorParams = {
  entryMode?: 'anchor' | 'checklist';
  taskId?: string;
  taskTitle?: string;
  lastStep?: string | null;
  promptText?: string;
  freezeLevel?: FreezeLevel;
  prefetchedStep?: string;
  prefetchedSource?: 'gemini' | 'proxy' | 'offline_heuristic';
};

export type RootStackParamList = {
  Home: { autoFocus?: boolean } | undefined;
  Breath: AnchorParams | undefined;
  Anchor: AnchorParams | undefined;
  WelcomeOnboarding: undefined;
  OnboardingQuiz: undefined;
  Paywall: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Safely register Android Home-Screen Widget handler (active in standalone APK, no-op in Expo Go)
try {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  const { widgetTaskHandler } = require('@/widgets/widgetTaskHandler');
  if (typeof registerWidgetTaskHandler === 'function') {
    registerWidgetTaskHandler(widgetTaskHandler);
  }
} catch {
  // Expected in Expo Go where native widget module isn't bundled
}

const LINKING_CONFIG = {
  prefixes: ['shift://'],
  config: {
    screens: {
      Home: 'home',
      Breath: 'rescue',
      Anchor: 'anchor',
      OnboardingQuiz: 'quiz',
      Paywall: 'paywall',
    },
  },
};

function AppNavigator() {
  const [initialRoute, setInitialRoute] = useState<keyof RootStackParamList | null>(null);
  const [showAnimatedSplash, setShowAnimatedSplash] = useState(true);
  const [fontReady, setFontReady] = useState(false);
  const navRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const { theme } = useTheme();

  const [fontsLoaded, fontError] = useFonts({
    Lexend_300Light,
    Lexend_400Regular,
    Lexend_600SemiBold,
    Lexend_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      setFontReady(true);
      return;
    }
    const fontFallback = setTimeout(() => setFontReady(true), 1200);
    return () => clearTimeout(fontFallback);
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (initialRoute && fontReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [initialRoute, fontReady]);

  const lastNotificationResponse = Notifications.useLastNotificationResponse();
  const handledNotifIdRef = useRef<string | null>(null);

  const handleNotificationNavigation = (notifId?: string) => {
    if (notifId && handledNotifIdRef.current === notifId) return;
    if (notifId) handledNotifIdRef.current = notifId;

    setShowAnimatedSplash(false);
    if (!navRef.current?.isReady()) return;

    const currentRoute = navRef.current.getCurrentRoute()?.name;
    // Never kick the user out of an active Breath or Anchor rescue session
    if (currentRoute === 'Anchor' || currentRoute === 'Breath') {
      return;
    }
    navRef.current.navigate('Home', { autoFocus: true });
  };

  useEffect(() => {
    if (lastNotificationResponse) {
      handleNotificationNavigation(lastNotificationResponse.notification.request.identifier);
    }
  }, [lastNotificationResponse]);

  useEffect(() => {
    trackEvent('app_open');
    Linking.getInitialURL()
      .then((url) => {
        if (url && url.startsWith('shift://')) {
          setShowAnimatedSplash(false);
        }
      })
      .catch(() => {});

    getSubscriptionState()
      .then(() => {
        setInitialRoute('Home');
      })
      .catch(() => {
        setInitialRoute('Home');
      });

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationNavigation(response.notification.request.identifier);
    });

    return () => sub.remove();
  }, []);

  if (!initialRoute || !fontReady) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={theme.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <NavigationContainer ref={navRef} linking={LINKING_CONFIG}>
        <Stack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{ headerShown: false, animation: 'fade' }}
        >
          <Stack.Screen name="WelcomeOnboarding" component={WelcomeOnboardingScreen} />
          <Stack.Screen name="OnboardingQuiz" component={OnboardingQuizScreen} />
          <Stack.Screen name="Paywall" component={PaywallScreen} />
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Breath" component={BreathScreen} />
          <Stack.Screen name="Anchor" component={AnchorScreen} />
        </Stack.Navigator>
      </NavigationContainer>
      {showAnimatedSplash ? (
        <AnimatedSplashOverlay onFinish={() => setShowAnimatedSplash(false)} />
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
