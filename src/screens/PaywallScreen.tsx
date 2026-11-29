// src/screens/PaywallScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import {
  getSubscriptionState,
  setProStatus,
  SubscriptionState,
} from '@/services/subscriptionService';
import { trackEvent } from '@/services/analytics';
import { useTheme } from '@/theme/ThemeContext';

export default function PaywallScreen() {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const [selectedPlan, setSelectedPlan] = useState<'ANNUAL' | 'MONTHLY'>('ANNUAL');
  const [subState, setSubState] = useState<SubscriptionState | null>(null);
  const [showDismissButton, setShowDismissButton] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    getSubscriptionState().then(setSubState);
    trackEvent('paywall_viewed');

    // Subtle 3-second delay for dismiss button to encourage trial consideration
    const timer = setTimeout(() => {
      setShowDismissButton(true);
    }, 2800);

    return () => clearTimeout(timer);
  }, []);

  const handleStartTrial = async () => {
    setIsProcessing(true);
    trackEvent('paywall_cta_clicked', { plan: selectedPlan, price: selectedPlan === 'ANNUAL' ? 34.99 : 9.99 });
    try {
      // Beta mode: Set Pro status locally so full experience can be tested
      await setProStatus(true);
      Alert.alert(
        'Pro Activated (Beta Access)',
        'Unlimited 120-second rescues, AI task deconstruction, and custom focus audio are now unlocked!',
        [
          {
            text: 'Let’s Get Unstuck',
            onPress: () => navigation.navigate('Home'),
          },
        ]
      );
    } catch {
      Alert.alert('Notice', 'Unable to activate trial right now.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRestorePurchases = async () => {
    trackEvent('paywall_cta_clicked', { action: 'restore' });
    const current = await getSubscriptionState();
    if (current.isPro) {
      Alert.alert('Restored', 'Your Pro access is active on this device.', [
        { text: 'Continue', onPress: () => navigation.navigate('Home') },
      ]);
    } else {
      Alert.alert(
        'No Active Store Purchase Found',
        'Store billing is in beta mode. Tap "Start 7-Day Free Trial" to unlock Pro locally.'
      );
    }
  };

  const handleDismiss = () => {
    navigation.navigate('Home');
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      <View style={styles.container}>
        {/* Top Dismiss Button */}
        <View style={styles.topNav}>
          {showDismissButton ? (
            <TouchableOpacity onPress={handleDismiss} style={[styles.closeBtn, { backgroundColor: theme.surfaceSoft }]}>
              <Text style={[styles.closeBtnText, { color: theme.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 32, height: 32 }} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Personalized Header */}
          <View style={styles.header}>
            <View style={[styles.scorePill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
              <Text style={[styles.scorePillText, { color: theme.accent }]}>
                Friction score: {subState?.frictionScore || 84}%
              </Text>
            </View>
            <Text style={[styles.headline, { color: theme.textPrimary }]}>Your 120-second rescue plan is ready</Text>
            <Text style={[styles.subheadline, { color: theme.textSecondary }]}>
              Break task friction on command. Zero willpower, zero guilt.
            </Text>
          </View>

          {/* Trial Timeline Visual */}
          <View style={[styles.timelineCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.timelineTitle, { color: theme.textMuted }]}>How your 7-day free trial works</Text>

            <View style={styles.timelineItem}>
              <View style={[styles.timelineDotActive, { backgroundColor: theme.accent }]} />
              <View style={styles.timelineTextCol}>
                <Text style={[styles.timelineStepHeader, { color: theme.textPrimary }]}>Today • $0.00 due</Text>
                <Text style={[styles.timelineStepDesc, { color: theme.textSecondary }]}>
                  Instant access to unlimited 120s rescues, AI task shrinking & focus audio.
                </Text>
              </View>
            </View>

            <View style={[styles.timelineConnector, { backgroundColor: theme.border }]} />

            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, { backgroundColor: theme.border }]} />
              <View style={styles.timelineTextCol}>
                <Text style={[styles.timelineStepHeader, { color: theme.textPrimary }]}>Day 5 • Gentle reminder</Text>
                <Text style={[styles.timelineStepDesc, { color: theme.textSecondary }]}>
                  We notify you 48 hours before trial ends. No hidden surprises.
                </Text>
              </View>
            </View>

            <View style={[styles.timelineConnector, { backgroundColor: theme.border }]} />

            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, { backgroundColor: theme.border }]} />
              <View style={styles.timelineTextCol}>
                <Text style={[styles.timelineStepHeader, { color: theme.textPrimary }]}>Day 7 • Annual plan begins</Text>
                <Text style={[styles.timelineStepDesc, { color: theme.textSecondary }]}>
                  $34.99/year ($2.92/month) after 7-day trial. Cancel anytime with 1 tap.
                </Text>
              </View>
            </View>
          </View>

          {/* Plan Selector */}
          <View style={styles.plansContainer}>
            {/* Annual Plan (Pre-selected) */}
            <TouchableOpacity
              style={[
                styles.planCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
                selectedPlan === 'ANNUAL' && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
              ]}
              onPress={() => setSelectedPlan('ANNUAL')}
              activeOpacity={0.88}
            >
              <View style={[styles.saveBadge, { backgroundColor: theme.accent }]}>
                <Text style={[styles.saveBadgeText, { color: theme.accentText }]}>Save 71% • 7-day free trial</Text>
              </View>
              <View style={styles.planRow}>
                <View style={styles.planRadioCol}>
                  <View style={[styles.radioOuter, { borderColor: selectedPlan === 'ANNUAL' ? theme.accent : theme.border }]}>
                    {selectedPlan === 'ANNUAL' && <View style={[styles.radioInner, { backgroundColor: theme.accent }]} />}
                  </View>
                  <View>
                    <Text style={[styles.planName, { color: theme.textPrimary }]}>Annual access</Text>
                    <Text style={[styles.planPeriod, { color: theme.textSecondary }]}>7 days free, then $34.99/yr</Text>
                  </View>
                </View>
                <Text style={[styles.planPrice, { color: theme.textPrimary }]}>$2.92<Text style={[styles.planPerMonth, { color: theme.textMuted }]}>/mo</Text></Text>
              </View>
            </TouchableOpacity>

            {/* Monthly Plan */}
            <TouchableOpacity
              style={[
                styles.planCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
                selectedPlan === 'MONTHLY' && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
              ]}
              onPress={() => setSelectedPlan('MONTHLY')}
              activeOpacity={0.88}
            >
              <View style={styles.planRow}>
                <View style={styles.planRadioCol}>
                  <View style={[styles.radioOuter, { borderColor: selectedPlan === 'MONTHLY' ? theme.accent : theme.border }]}>
                    {selectedPlan === 'MONTHLY' && <View style={[styles.radioInner, { backgroundColor: theme.accent }]} />}
                  </View>
                  <View>
                    <Text style={[styles.planName, { color: theme.textPrimary }]}>Monthly access</Text>
                    <Text style={[styles.planPeriod, { color: theme.textSecondary }]}>Billed monthly, cancel anytime</Text>
                  </View>
                </View>
                <Text style={[styles.planPrice, { color: theme.textPrimary }]}>$9.99<Text style={[styles.planPerMonth, { color: theme.textMuted }]}>/mo</Text></Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Action Button */}
          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: theme.accent, shadowColor: theme.accent }]}
            onPress={handleStartTrial}
            disabled={isProcessing}
            accessibilityLabel="Start 7-Day Free Trial"
          >
            <Text style={[styles.ctaButtonText, { color: theme.accentText }]}>
              {selectedPlan === 'ANNUAL' ? 'Start 7-day free trial ➔' : 'Unlock monthly pro ➔'}
            </Text>
            <Text style={[styles.ctaSubtext, { color: theme.accentText, opacity: 0.85 }]}>
              {selectedPlan === 'ANNUAL'
                ? '$34.99/year after 7-day trial • Cancel anytime'
                : '$9.99/month • Cancel anytime'}
            </Text>
          </TouchableOpacity>

          {/* Free Tier Fallback */}
          {showDismissButton && (
            <TouchableOpacity style={styles.fallbackBtn} onPress={handleDismiss}>
              <Text style={[styles.fallbackBtnText, { color: theme.textSecondary }]}>
                Or continue with 3 free weekly rescues ➔
              </Text>
            </TouchableOpacity>
          )}

          {/* Footer Terms & Restore Purchases */}
          <View style={styles.legalRow}>
            <TouchableOpacity onPress={handleRestorePurchases}>
              <Text style={styles.legalText}>Restore Purchases</Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>•</Text>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  'Terms of Service',
                  'Shift is a non-clinical productivity and somatic grounding tool. Subscriptions renew automatically unless cancelled 24 hours before renewal.'
                )
              }
            >
              <Text style={styles.legalText}>Terms of Service</Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>•</Text>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  'Privacy Policy',
                  'Your quiz profile, rescue stats, and API keys are stored 100% locally on your device. Task prompts are only sent to Gemini when you configure an API key.'
                )
              }
            >
              <Text style={styles.legalText}>Privacy Policy</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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
    paddingHorizontal: 22,
  },
  topNav: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E2536',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 30,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  scorePill: {
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    marginBottom: 12,
  },
  scorePillText: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  headline: {
    color: '#F9FAFB',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 32,
  },
  subheadline: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  timelineCard: {
    backgroundColor: '#111522',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#212A3D',
    marginBottom: 20,
  },
  timelineTitle: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 14,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineDotActive: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#2DD4BF',
    marginTop: 4,
    marginRight: 12,
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#2C3549',
    marginTop: 4,
    marginRight: 12,
  },
  timelineConnector: {
    width: 2,
    height: 18,
    backgroundColor: '#1E2536',
    marginLeft: 5,
    marginVertical: 2,
  },
  timelineTextCol: {
    flex: 1,
  },
  timelineStepHeader: {
    color: '#F9FAFB',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  timelineStepDesc: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 16,
  },
  plansContainer: {
    gap: 12,
    marginBottom: 20,
  },
  planCard: {
    backgroundColor: '#111522',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#212A3D',
  },
  planCardSelected: {
    borderColor: '#2DD4BF',
    backgroundColor: '#141A29',
  },
  saveBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#2DD4BF',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    marginBottom: 10,
  },
  saveBadgeText: {
    color: '#08090C',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  planRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planRadioCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#374151',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterSelected: {
    borderColor: '#2DD4BF',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2DD4BF',
  },
  planName: {
    color: '#F9FAFB',
    fontSize: 15,
    fontWeight: '700',
  },
  planPeriod: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  planPrice: {
    color: '#F9FAFB',
    fontSize: 20,
    fontWeight: '800',
  },
  planPerMonth: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },
  ctaButton: {
    backgroundColor: '#2DD4BF',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: 12,
  },
  ctaButtonText: {
    color: '#08090C',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  ctaSubtext: {
    color: 'rgba(8, 9, 12, 0.75)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  fallbackBtn: {
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 16,
  },
  fallbackBtnText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  legalRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  legalText: {
    color: '#475569',
    fontSize: 11,
  },
  legalDot: {
    color: '#475569',
    fontSize: 11,
  },
});
