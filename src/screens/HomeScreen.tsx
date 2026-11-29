// src/screens/HomeScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  Alert,
  Switch,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { CrisisSupportModal } from '@/components/CrisisSupportModal';
import { getWinsThisWeek } from '@/services/statsService';
import {
  getPinnedPanicEnabled,
  getReminderSettings,
  REMINDER_PRESET_LABELS,
  ReminderPreset,
  ReminderSettings,
  setDailyReminder,
  setPinnedPanicNotification,
} from '@/services/reminderService';
import { MAX_STUCK_SLOTS, StuckTask } from '@/services/stuckQueueService';
import {
  ALL_FUNNEL_EVENTS,
  clearFunnelEvents,
  FunnelEvent,
  FunnelEventName,
  getFunnelSummary,
  trackEvent,
} from '@/services/analytics';
import { canStartRescue } from '@/services/subscriptionService';
import { useShiftStore } from '@/store/useShiftStore';
import { useTheme } from '@/theme/ThemeContext';

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const isFocused = useIsFocused();
  const { theme, isDark, toggleTheme } = useTheme();
  const {
    stats,
    subscription: subState,
    stuckQueue,
    weeklyReport,
    hydrate,
    parkTask,
    resolveTask,
  } = useShiftStore();

  const [showCrisisModal, setShowCrisisModal] = useState(false);
  const [reminder, setReminder] = useState<ReminderSettings>({ enabled: false, preset: '9:30' });
  const [pinnedEnabled, setPinnedEnabled] = useState(false);
  const [showOffloadModal, setShowOffloadModal] = useState(false);
  const [offloadInput, setOffloadInput] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [showDebugModal, setShowDebugModal] = useState(false);
  const [debugCounts, setDebugCounts] = useState<Record<FunnelEventName, number> | null>(null);
  const [debugRecent, setDebugRecent] = useState<FunnelEvent[]>([]);

  const handleOpenDebug = async () => {
    const summary = await getFunnelSummary();
    setDebugCounts(summary.counts);
    setDebugRecent(summary.recent);
    setShowDebugModal(true);
  };

  useEffect(() => {
    if (isFocused) {
      hydrate();
      getReminderSettings().then(setReminder);
      getPinnedPanicEnabled().then(setPinnedEnabled);

      // Refresh Android Home-Screen Widget when app opens (no-op in Expo Go)
      try {
        const { requestWidgetUpdate } = require('react-native-android-widget');
        const { ShiftPanicWidget } = require('@/widgets/ShiftPanicWidget');
        if (typeof requestWidgetUpdate === 'function') {
          requestWidgetUpdate({
            widgetName: 'ShiftPanicWidget',
            renderWidget: () => React.createElement(ShiftPanicWidget),
          }).catch(() => {});
        }
      } catch {}
    }
  }, [isFocused, hydrate]);

  const handleAddOffload = async () => {
    const res = await parkTask(offloadInput);
    if (!res.added) {
      Alert.alert('Brain Offload', res.reason || 'Could not add task.');
      return;
    }
    setOffloadInput('');
    setShowOffloadModal(false);
  };

  const handleResolveOffload = async (id: string) => {
    await resolveTask(id);
  };

  const handleResumeTask = async (task: StuckTask) => {
    const gateCheck = await canStartRescue();
    if (!gateCheck.allowed) {
      Alert.alert(
        'Weekly Free Limit Reached',
        'You have used your 3 free weekly rescues. Upgrade to Pro for unlimited somatic interventions.',
        [
          { text: 'View Pro Plan', onPress: () => navigation.navigate('Paywall') },
          { text: 'Maybe Later', style: 'cancel' },
        ]
      );
      return;
    }
    trackEvent('rescue_started', { mode: 'resume_queue' });
    navigation.navigate('Breath', {
      entryMode: 'anchor',
      taskId: task.id,
      taskTitle: task.title,
      lastStep: task.lastStep,
    });
  };

  const handleToggleReminder = async (nextEnabled: boolean) => {
    const updated = await setDailyReminder(nextEnabled, reminder.preset);
    setReminder(updated);
    if (nextEnabled && !updated.enabled) {
      Alert.alert('Notifications Off', 'Enable notification permissions in settings to receive daily unblock pings.');
    }
  };

  const handleCycleReminderTime = async () => {
    const order: ReminderPreset[] = ['9:30', '14:00', '19:00'];
    const nextPreset = order[(order.indexOf(reminder.preset) + 1) % order.length];
    const updated = await setDailyReminder(reminder.enabled, nextPreset);
    setReminder(updated);
  };

  const handleStartRescue = async (mode: 'anchor' | 'checklist' = 'anchor') => {
    const gateCheck = await canStartRescue();
    if (!gateCheck.allowed) {
      Alert.alert(
        'Weekly Free Limit Reached',
        'You have used your 3 free weekly rescues. Upgrade to Pro for unlimited somatic interventions and live AI deconstruction.',
        [
          { text: 'View Pro Plan', onPress: () => navigation.navigate('Paywall') },
          { text: 'Maybe Later', style: 'cancel' },
        ]
      );
      return;
    }

    trackEvent('rescue_started', { mode });
    if (mode === 'checklist') {
      navigation.navigate('Anchor', { entryMode: 'checklist' });
    } else {
      navigation.navigate('Breath');
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Top Header Row */}
        <View style={styles.headerRow}>
          {/* Subscription Tier Pill */}
          {subState?.isPro ? (
            <TouchableOpacity
              style={[styles.proPill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
              onPress={() => navigation.navigate('Paywall')}
            >
              <View style={styles.pillRow}>
                <Ionicons name="sparkles" size={12} color={theme.accent} />
                <Text style={[styles.proPillText, { color: theme.accent }]}>Pro unlimited</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.freePill, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={() => navigation.navigate('Paywall')}
            >
              <View style={styles.pillRow}>
                <Ionicons name="flash-outline" size={12} color={theme.textSecondary} />
                <Text style={[styles.freePillText, { color: theme.textSecondary }]}>
                  {subState?.weeklyRescuesRemaining ?? 3}/3 free left
                </Text>
              </View>
            </TouchableOpacity>
          )}

          <View style={styles.headerRightGroup}>
            <TouchableOpacity
              style={[styles.themeToggleBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={toggleTheme}
              accessibilityLabel={isDark ? 'Switch to Light Sage theme' : 'Switch to Dark Lavender theme'}
            >
              <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={16} color={theme.accent} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.crisisHelpPill, { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder }]}
              onPress={() => setShowCrisisModal(true)}
              accessibilityLabel="Crisis support and helplines"
            >
              <View style={styles.pillRow}>
                <Ionicons name="heart-outline" size={12} color={theme.secondaryAccent} />
                <Text style={[styles.crisisHelpPillText, { color: theme.secondaryAccent }]}>Helplines</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Brand Center Hero (Long-press logo for Funnel Debug) */}
        <View style={styles.heroSection}>
          <TouchableOpacity onLongPress={handleOpenDebug} delayLongPress={600} activeOpacity={0.9}>
            <Image
              source={require('../../assets/icon.png')}
              style={[styles.logoImage, { borderColor: theme.accentBorder }]}
              resizeMode="contain"
            />
          </TouchableOpacity>
          <Text style={[styles.brandTitle, { color: theme.textPrimary }]}>Shift</Text>
          <Text style={[styles.tagline, { color: theme.accent }]}>Get unstuck in 120 seconds</Text>
          <Text style={[styles.description, { color: theme.textSecondary }]}>
            When starting feels overwhelming, thinking harder adds pressure. Take a calm breath and shrink one task into a 2-minute step.
          </Text>
        </View>

        {/* Rescue Wins Counter (Offline Progress Proof) */}
        {stats.totalRescues > 0 ? (
          <View>
            <TouchableOpacity
              style={[styles.statsCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={() => setShowReportModal(true)}
              activeOpacity={0.85}
            >
              <View style={styles.statCol}>
                <Text style={[styles.statNumber, { color: theme.accent }]}>{stats.totalRescues}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>Rescues</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
              <View style={styles.statCol}>
                <Text style={[styles.statNumber, { color: theme.accent }]}>{getWinsThisWeek(stats)}</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>This week</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
              <View style={styles.statCol}>
                <Text style={[styles.statNumber, { color: theme.accent }]}>{stats.minutesBroken}m</Text>
                <Text style={[styles.statLabel, { color: theme.textMuted }]}>Focus mins</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.reportPillBtn}
              onPress={() => setShowReportModal(true)}
            >
              <View style={styles.pillRow}>
                <Ionicons name="bar-chart-outline" size={14} color={theme.accent} />
                <Text style={[styles.reportPillText, { color: theme.accent }]}>View weekly friction report ➔</Text>
              </View>
            </TouchableOpacity>

            {stats.recentSteps && stats.recentSteps.length > 0 && (
              <View style={[styles.recentWinsCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={[styles.recentWinsTitle, { color: theme.textMuted }]}>Recent unblocked steps</Text>
                {stats.recentSteps.slice(0, 3).map((item, idx) => (
                  <View key={idx} style={styles.recentWinRow}>
                    {item.proofUri ? (
                      <Image source={{ uri: item.proofUri }} style={[styles.recentWinThumb, { borderColor: theme.accentBorder }]} />
                    ) : null}
                    <Text style={[styles.recentWinItem, { color: theme.textSecondary }]} numberOfLines={1}>
                      ✓ {item.step}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={[styles.statsCardEmpty, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.statsCardEmptyText, { color: theme.textSecondary }]}>
              {subState?.frictionProfile
                ? `Calibrated for ${subState.frictionProfile.split(' (')[0].toLowerCase()}. Tap below to begin.`
                : 'Ready for your first gentle reset. Tap below.'}
            </Text>
          </View>
        )}

        {/* Brain Offload (Max 3 Slots, Zero Due Dates) */}
        <View style={styles.offloadSection}>
          <View style={styles.offloadHeader}>
            <View style={styles.pillRow}>
              <Ionicons name="layers-outline" size={14} color={theme.textSecondary} />
              <Text style={[styles.offloadTitle, { color: theme.textSecondary }]}>
                Brain offload ({stuckQueue.length}/{MAX_STUCK_SLOTS})
              </Text>
            </View>
            {stuckQueue.length < MAX_STUCK_SLOTS && (
              <TouchableOpacity style={styles.offloadAddBtn} onPress={() => setShowOffloadModal(true)}>
                <Text style={[styles.offloadAddLink, { color: theme.accent }]}>+ Park a task</Text>
              </TouchableOpacity>
            )}
          </View>

          {stuckQueue.length === 0 ? (
            <TouchableOpacity
              style={[styles.offloadEmptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={() => setShowOffloadModal(true)}
            >
              <Text style={[styles.offloadEmptyText, { color: theme.textMuted }]}>
                Park up to 3 looming tasks here — Shift remembers where you left off.
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.offloadList}>
              {stuckQueue.map((task) => (
                <View key={task.id} style={[styles.offloadItem, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <TouchableOpacity
                    style={styles.offloadItemMain}
                    onPress={() => handleResumeTask(task)}
                  >
                    <Text style={[styles.offloadItemTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                      {task.title}
                    </Text>
                    <Text style={[styles.offloadItemSub, { color: theme.accent }]} numberOfLines={1}>
                      {task.lastStep
                        ? `Last step: "${task.lastStep}" • Tap to resume ➔`
                        : 'Tap to begin ➔'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.offloadDoneBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
                    onPress={() => handleResolveOffload(task.id)}
                    accessibilityLabel="Mark parked task done"
                  >
                    <Text style={[styles.offloadDoneText, { color: theme.accent }]}>✓</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Primary Call-to-Action (Single Dominant Focus, >= 48px target) */}
        <View style={styles.actionSection}>
          <TouchableOpacity
            style={[styles.mainButton, { backgroundColor: theme.accent, shadowColor: theme.accent }]}
            onPress={() => handleStartRescue('anchor')}
            activeOpacity={0.88}
            accessibilityLabel="Calm and Unstick. Start 120-second rescue"
          >
            <View style={styles.mainButtonTitleRow}>
              <Ionicons name="water-outline" size={22} color={theme.accentText} />
              <Text style={[styles.mainButtonText, { color: theme.accentText }]}>Calm + Unstick</Text>
            </View>
            <Text style={[styles.mainButtonSubtext, { color: theme.accentText, opacity: 0.85 }]}>
              Gentle breath + 1 tiny step + focus sound
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickStepsLinkBtn}
            onPress={() => handleStartRescue('checklist')}
            activeOpacity={0.8}
            accessibilityLabel="Instant Micro-Steps checklist"
          >
            <View style={styles.pillRow}>
              <Ionicons name="flash-outline" size={14} color={theme.accent} />
              <Text style={[styles.quickStepsLinkText, { color: theme.accent }]}>
                Or skip breathing → 3-step checklist
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Gentle Daily Re-Entry Ping & Pinned Shade Shortcut */}
        <View style={[styles.reminderCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.reminderLeft}>
            <View style={styles.pillRow}>
              <Ionicons name="notifications-outline" size={15} color={theme.textPrimary} />
              <Text style={[styles.reminderTitle, { color: theme.textPrimary }]}>Daily unblock ping</Text>
            </View>
            <TouchableOpacity onPress={handleCycleReminderTime}>
              <Text style={[styles.reminderSub, { color: theme.textMuted }]}>
                {reminder.enabled
                  ? `Gentle check-in at ${REMINDER_PRESET_LABELS[reminder.preset].label} (tap to change)`
                  : `Off • Tap time (${REMINDER_PRESET_LABELS[reminder.preset].label}) or toggle on`}
              </Text>
            </TouchableOpacity>
          </View>
          <Switch
            value={reminder.enabled}
            onValueChange={handleToggleReminder}
            trackColor={{ false: theme.border, true: theme.accentBorder }}
            thumbColor={reminder.enabled ? theme.accent : theme.textMuted}
          />
        </View>

        <View style={[styles.reminderCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.reminderLeft}>
            <View style={styles.pillRow}>
              <Ionicons name="bookmark-outline" size={15} color={theme.textPrimary} />
              <Text style={[styles.reminderTitle, { color: theme.textPrimary }]}>Pinned shade shortcut</Text>
            </View>
            <Text style={[styles.reminderSub, { color: theme.textMuted }]}>
              Keep "Frozen? Tap to reset" in your notification shade
            </Text>
          </View>
          <Switch
            value={pinnedEnabled}
            onValueChange={async (val) => {
              const res = await setPinnedPanicNotification(val);
              setPinnedEnabled(res);
            }}
            trackColor={{ false: theme.border, true: theme.accentBorder }}
            thumbColor={pinnedEnabled ? theme.accent : theme.textMuted}
          />
        </View>

        {/* Retake Diagnostic Link */}
        <TouchableOpacity
          style={styles.retakeQuizBtn}
          onPress={() => navigation.navigate('OnboardingQuiz')}
        >
          <View style={styles.pillRow}>
            <Ionicons name="options-outline" size={14} color={theme.textMuted} />
            <Text style={[styles.retakeQuizText, { color: theme.textMuted }]}>Tune profile / retake quiz</Text>
          </View>
        </TouchableOpacity>

        {/* Upgrade Callout (if on free tier) */}
        {!subState?.isPro && (
          <TouchableOpacity
            style={[styles.upgradeCallout, { backgroundColor: theme.surface, borderColor: theme.accentBorder }]}
            onPress={() => navigation.navigate('Paywall')}
          >
            <View style={styles.pillRow}>
              <Ionicons name="star-outline" size={14} color={theme.accent} />
              <Text style={[styles.upgradeCalloutText, { color: theme.accent }]}>
                Unlock unlimited rescues & focus audio ➔
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Bottom Compliance & Safety Footer */}
        <View style={styles.footer}>
          <Text style={[styles.complianceText, { color: theme.textMuted }]}>
            Wellness & focus support tool — not a medical device or clinical treatment.
          </Text>
          <TouchableOpacity style={styles.helplineBtnFooter} onPress={() => setShowCrisisModal(true)}>
            <Text style={[styles.helplineLink, { color: theme.secondaryAccent }]}>
              In severe emotional distress? Connect with free 24/7 helplines ➔
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Verified Government & Global Crisis Modal */}
      <CrisisSupportModal
        visible={showCrisisModal}
        onClose={() => setShowCrisisModal(false)}
      />

      {/* Weekly Friction Report Modal */}
      <Modal visible={showReportModal} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Weekly friction report</Text>
            <Text style={[styles.modalDesc, { color: theme.textSecondary }]}>
              Your local patterns over the last 7 days — proof of momentum without guilt.
            </Text>

            <View style={[styles.reportRow, { borderBottomColor: theme.border }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Rescues this week</Text>
              <Text style={[styles.reportValue, { color: theme.textPrimary }]}>
                {weeklyReport?.resolvedThisWeek ?? 0} / {weeklyReport?.totalThisWeek ?? 0} unstuck
              </Text>
            </View>
            <View style={[styles.reportRow, { borderBottomColor: theme.border }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Danger zone window</Text>
              <Text style={[styles.reportValue, { color: theme.textPrimary }]}>{weeklyReport?.dangerZoneWindow ?? '—'}</Text>
            </View>
            <View style={[styles.reportRow, { borderBottomColor: theme.border }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Fastest unblocker</Text>
              <Text style={[styles.reportValue, { color: theme.textPrimary }]}>{weeklyReport?.topUnblocker ?? '—'}</Text>
            </View>
            <View style={[styles.reportRow, { borderBottomWidth: 0 }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Top friction area</Text>
              <Text style={[styles.reportValue, { color: theme.textPrimary }]}>{weeklyReport?.topCategory ?? '—'}</Text>
            </View>

            <TouchableOpacity
              style={[styles.modalSaveBtn, { backgroundColor: theme.accent, flex: 0, marginTop: 14 }]}
              onPress={() => setShowReportModal(false)}
            >
              <Text style={[styles.modalSaveBtnText, { color: theme.accentText }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Hidden Funnel Analytics Debug Modal (Long-Press Logo) */}
      <Modal visible={showDebugModal} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border, maxHeight: '82%' }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Funnel analytics debug</Text>
            <Text style={[styles.modalDesc, { color: theme.textSecondary }]}>
              Started: {debugCounts?.rescue_started ?? 0} • Completed: {debugCounts?.anchor_completed ?? 0} • Abandoned: {debugCounts?.rescue_abandoned ?? 0}
              {'\n'}Completion Rate:{' '}
              {debugCounts && debugCounts.rescue_started > 0
                ? `${Math.round((debugCounts.anchor_completed / debugCounts.rescue_started) * 100)}%`
                : '0%'}
            </Text>

            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator>
              {ALL_FUNNEL_EVENTS.map((evName) => (
                <View key={evName} style={[styles.reportRow, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>{evName}</Text>
                  <Text style={[styles.reportValue, { color: theme.textPrimary }]}>{debugCounts?.[evName] ?? 0}</Text>
                </View>
              ))}

              <Text style={[styles.recentWinsTitle, { color: theme.textMuted, marginTop: 12 }]}>Recent events</Text>
              {debugRecent.map((ev, i) => (
                <Text key={i} style={[styles.debugEventLine, { color: theme.textMuted }]} numberOfLines={1}>
                  {new Date(ev.timestamp).toLocaleTimeString()} • {ev.name} ({ev.sessionId.slice(-4)})
                </Text>
              ))}
            </ScrollView>

            <View style={[styles.modalActions, { marginTop: 14 }]}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: theme.surfaceSoft }]}
                onPress={async () => {
                  await clearFunnelEvents();
                  const refreshed = await getFunnelSummary();
                  setDebugCounts(refreshed.counts);
                  setDebugRecent(refreshed.recent);
                }}
              >
                <Text style={[styles.modalCancelBtnText, { color: theme.textSecondary }]}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, { backgroundColor: theme.accent }]}
                onPress={() => setShowDebugModal(false)}
              >
                <Text style={[styles.modalSaveBtnText, { color: theme.accentText }]}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Brain Offload Modal */}
      <Modal visible={showOffloadModal} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Park a stuck task</Text>
            <Text style={[styles.modalDesc, { color: theme.textSecondary }]}>
              No deadlines, no guilt. Shift will remember your progress until it is done.
            </Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.bg, color: theme.textPrimary, borderColor: theme.border }]}
              placeholder="e.g., Reply to Sarah's email, Fix login bug..."
              placeholderTextColor={theme.textMuted}
              value={offloadInput}
              onChangeText={setOffloadInput}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalSaveBtn, { backgroundColor: theme.accent }]} onPress={handleAddOffload}>
                <Text style={[styles.modalSaveBtnText, { color: theme.accentText }]}>Park task</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: theme.surfaceSoft }]}
                onPress={() => {
                  setOffloadInput('');
                  setShowOffloadModal(false);
                }}
              >
                <Text style={[styles.modalCancelBtnText, { color: theme.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    marginBottom: 20,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  offloadAddBtn: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  helplineBtnFooter: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mainButtonTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proPill: {
    backgroundColor: 'rgba(45, 212, 191, 0.15)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2DD4BF',
  },
  proPillText: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  freePill: {
    backgroundColor: '#171E2D',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A354A',
  },
  freePillText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  crisisHelpPill: {
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  crisisHelpPillText: {
    color: '#A5B4FC',
    fontSize: 11,
    fontWeight: '600',
  },
  heroSection: {
    alignItems: 'center',
    paddingHorizontal: 10,
    marginBottom: 16,
  },
  logoImage: {
    width: 86,
    height: 86,
    borderRadius: 22,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.25)',
  },
  brandTitle: {
    color: '#F9FAFB',
    fontFamily: 'Lexend_700Bold',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 4,
  },
  tagline: {
    color: '#2DD4BF',
    fontFamily: 'Lexend_400Regular',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
    letterSpacing: 0.4,
  },
  description: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#121622',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#212A3D',
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statsCardEmpty: {
    backgroundColor: '#10141E',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#1C2333',
    marginBottom: 16,
    alignItems: 'center',
  },
  statsCardEmptyText: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
  },
  recentWinsCard: {
    backgroundColor: '#0F131D',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#1E2536',
    marginBottom: 14,
  },
  recentWinsTitle: {
    color: '#64748B',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  recentWinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 5,
  },
  recentWinThumb: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
  },
  recentWinItem: {
    color: '#CBD5E1',
    fontSize: 12,
    flex: 1,
  },
  statCol: {
    alignItems: 'center',
  },
  statNumber: {
    color: '#2DD4BF',
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    color: '#64748B',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#263145',
  },
  actionSection: {
    alignItems: 'center',
    marginVertical: 12,
  },
  mainButton: {
    backgroundColor: '#2DD4BF',
    width: '100%',
    minHeight: 68,
    paddingVertical: 18,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
  },
  pulseIndicator: {
    position: 'absolute',
    top: 10,
    right: 14,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#08090C',
    opacity: 0.4,
  },
  mainButtonText: {
    color: '#08090C',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  mainButtonSubtext: {
    color: 'rgba(8, 9, 12, 0.75)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  quickStepsLinkBtn: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  quickStepsLinkText: {
    color: '#2DD4BF',
    fontSize: 13,
    fontWeight: '700',
  },
  offloadSection: {
    marginBottom: 10,
  },
  offloadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  offloadTitle: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  offloadAddLink: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '700',
  },
  offloadEmptyCard: {
    backgroundColor: '#10141E',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#242E42',
  },
  offloadEmptyText: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
  },
  offloadList: {
    gap: 8,
  },
  offloadItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111624',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#212A3D',
  },
  offloadItemMain: {
    flex: 1,
    paddingRight: 10,
  },
  offloadItemTitle: {
    color: '#F1F5F9',
    fontSize: 14,
    fontWeight: '700',
  },
  offloadItemSub: {
    color: '#2DD4BF',
    fontSize: 11,
    marginTop: 2,
  },
  offloadDoneBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  offloadDoneText: {
    color: '#2DD4BF',
    fontSize: 14,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalBox: {
    backgroundColor: '#111522',
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: '#262F42',
  },
  modalTitle: {
    color: '#F9FAFB',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalDesc: {
    color: '#9CA3AF',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  modalInput: {
    backgroundColor: '#181E2E',
    color: '#F9FAFB',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A354A',
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalSaveBtn: {
    flex: 1,
    backgroundColor: '#2DD4BF',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalSaveBtnText: {
    color: '#08090C',
    fontWeight: '700',
    fontSize: 14,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#1E2536',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelBtnText: {
    color: '#94A3B8',
    fontWeight: '600',
    fontSize: 14,
  },
  reportPillBtn: {
    alignSelf: 'center',
    marginTop: -8,
    marginBottom: 12,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  reportPillText: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '700',
  },
  reportRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E2536',
  },
  reportLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  reportValue: {
    color: '#F9FAFB',
    fontSize: 13,
    fontWeight: '700',
  },
  debugEventLine: {
    color: '#94A3B8',
    fontSize: 11,
    marginBottom: 4,
  },
  retakeQuizBtn: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  retakeQuizText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#10141E',
    borderWidth: 1,
    borderColor: '#1E2536',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  reminderLeft: {
    flex: 1,
    paddingRight: 10,
  },
  reminderTitle: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  reminderSub: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  upgradeCallout: {
    backgroundColor: '#121724',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.2)',
    alignItems: 'center',
    marginBottom: 16,
  },
  upgradeCalloutText: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 8,
  },
  complianceText: {
    color: '#4B5563',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 6,
    maxWidth: 320,
  },
  helplineLink: {
    color: '#818CF8',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
