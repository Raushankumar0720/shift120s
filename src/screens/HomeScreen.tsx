// src/screens/HomeScreen.tsx
import React, { useState, useEffect, useRef } from 'react';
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
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useNavigation, useIsFocused, useRoute } from '@react-navigation/native';
import { CalmHeroVisual } from '@/components/CalmHeroVisual';
import { CrisisSupportModal } from '@/components/CrisisSupportModal';
import { ScalePressable } from '@/components/ScalePressable';
import { getWinsThisWeek } from '@/services/statsService';
import {
  formatReminderTime,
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
import { FreezeLevel, PrimaryFriction, WorkContext } from '@/core/types';
import { checkCrisisIntent } from '@/utils/crisisGuard';
import { useShiftStore } from '@/store/useShiftStore';
import { useTheme } from '@/theme/ThemeContext';

const FREEZE_LEVELS: Array<{ id: FreezeLevel; label: string; hint: string }> = [
  { id: 'mild', label: 'Mild', hint: 'A bit hesitant' },
  { id: 'stuck', label: 'Stuck', hint: 'Can’t start' },
  { id: 'frozen', label: 'Frozen', hint: 'Drained / overwhelmed' },
];

function getQuickChips(
  primaryFriction: PrimaryFriction,
  workContext: WorkContext
): Array<{ label: string; icon: keyof typeof Ionicons.glyphMap; prompt: string }> {
  if (primaryFriction === 'comms') {
    return [
      { label: 'Reply to 1 chat', icon: 'chatbubble-outline', prompt: 'Replying to an unread message or chat' },
      { label: 'Overdue email', icon: 'mail-outline', prompt: 'Replying to an overdue email' },
      { label: 'Quick call', icon: 'call-outline', prompt: 'Making a dreaded phone call' },
      { label: '2-min tidy', icon: 'sparkles-outline', prompt: 'Tidying up my immediate space' },
    ];
  }
  if (primaryFriction === 'chores') {
    return [
      { label: 'Pick up 2 items', icon: 'sparkles-outline', prompt: 'Cleaning up a messy room or laundry' },
      { label: 'Open 1 bill', icon: 'document-text-outline', prompt: 'Opening an overdue bill or paperwork' },
      { label: 'Quick call', icon: 'call-outline', prompt: 'Making a dreaded phone call or errand' },
      { label: 'Unread message', icon: 'mail-outline', prompt: 'Replying to an overdue message' },
    ];
  }
  if (workContext === 'mobile') {
    return [
      { label: 'Outline in Notes', icon: 'create-outline', prompt: 'Starting a study or work outline on my phone' },
      { label: 'Unread email', icon: 'mail-outline', prompt: 'Replying to an overwhelming email' },
      { label: 'Difficult call', icon: 'call-outline', prompt: 'Making a dreaded phone call' },
      { label: 'Tidy space', icon: 'sparkles-outline', prompt: 'Cleaning up my room' },
    ];
  }
  return [
    { label: 'Work / study doc', icon: 'document-text-outline', prompt: 'Working on a report or study document' },
    { label: 'Touch 1 task', icon: 'code-slash-outline', prompt: 'Starting a difficult coding or work task' },
    { label: 'Unread email', icon: 'mail-outline', prompt: 'Replying to an overwhelming email' },
    { label: 'Tidy space', icon: 'sparkles-outline', prompt: 'Cleaning up a messy room' },
  ];
}

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const isFocused = useIsFocused();
  const { theme, isDark, toggleTheme } = useTheme();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const {
    stats,
    subscription: subState,
    stuckQueue,
    weeklyReport,
    hydrate,
    parkTask,
    resolveTask,
  } = useShiftStore();

  const [promptInput, setPromptInput] = useState('');
  const [inputHint, setInputHint] = useState<string | null>(null);
  const [freezeLevel, setFreezeLevel] = useState<FreezeLevel>('stuck');
  const [showCrisisModal, setShowCrisisModal] = useState(false);
  const [isCrisisTriggered, setIsCrisisTriggered] = useState(false);
  const [reminder, setReminder] = useState<ReminderSettings>({ enabled: false, hour: 9, minute: 30 });
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [draftHour12, setDraftHour12] = useState(9);
  const [draftMinute, setDraftMinute] = useState(30);
  const [draftAmPm, setDraftAmPm] = useState<'AM' | 'PM'>('AM');
  const [pinnedEnabled, setPinnedEnabled] = useState(false);
  const [showOffloadModal, setShowOffloadModal] = useState(false);
  const [offloadInput, setOffloadInput] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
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
    if (isFocused && route.params?.autoFocus) {
      const t = setTimeout(() => {
        inputRef.current?.focus();
      }, 220);
      navigation.setParams({ autoFocus: undefined });
      return () => clearTimeout(t);
    }
  }, [isFocused, route.params?.autoFocus, navigation]);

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

  const handleResumeTask = (task: StuckTask) => {
    trackEvent('rescue_started', { mode: 'resume_queue' });
    navigation.navigate('Breath', {
      entryMode: 'anchor',
      taskId: task.id,
      taskTitle: task.title,
      lastStep: task.lastStep,
      promptText: task.title,
      freezeLevel,
    });
  };

  const handleToggleReminder = async (nextEnabled: boolean) => {
    const updated = await setDailyReminder(nextEnabled, reminder.hour, reminder.minute);
    setReminder(updated);
    if (nextEnabled && !updated.enabled) {
      Alert.alert('Notifications Off', 'Enable notification permissions in settings to receive daily unblock pings.');
    }
  };

  const openCustomTimePicker = () => {
    const h24 = reminder.hour;
    setDraftAmPm(h24 >= 12 ? 'PM' : 'AM');
    setDraftHour12(h24 % 12 === 0 ? 12 : h24 % 12);
    setDraftMinute(reminder.minute);
    setShowTimePicker((prev) => !prev);
  };

  const handleSaveCustomTime = async () => {
    let h24 = draftHour12 % 12;
    if (draftAmPm === 'PM') h24 += 12;
    const updated = await setDailyReminder(true, h24, draftMinute);
    setReminder(updated);
    setShowTimePicker(false);
    if (!updated.enabled) {
      Alert.alert('Notifications Off', 'Enable notification permissions in settings to receive daily unblock pings.');
    }
  };

  const launchRescue = (taskText: string, mode: 'anchor' | 'checklist' = 'anchor') => {
    const clean = taskText.trim();
    if (!clean) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
      setInputHint('Type a quick word or tap one of the options below.');
      inputRef.current?.focus();
      return;
    }
    setInputHint(null);
    Keyboard.dismiss();

    const crisisCheck = checkCrisisIntent(clean);
    if (crisisCheck.isCrisis) {
      setIsCrisisTriggered(true);
      setShowCrisisModal(true);
      return;
    }

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    trackEvent('rescue_started', { mode });
    setPromptInput('');
    if (mode === 'checklist') {
      navigation.navigate('Anchor', {
        entryMode: 'checklist',
        promptText: clean,
        freezeLevel,
      });
    } else {
      navigation.navigate('Breath', {
        entryMode: 'anchor',
        promptText: clean,
        freezeLevel,
      });
    }
  };

  const primaryFriction = subState?.primaryFriction ?? 'deep_work';
  const workContext = subState?.workContext ?? 'hybrid';
  const quickChips = getQuickChips(primaryFriction, workContext);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Minimal Top Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity onLongPress={handleOpenDebug} delayLongPress={600} activeOpacity={0.85}>
            <View style={styles.brandRow}>
              <Image
                source={require('../../assets/icon.png')}
                style={[styles.logoSmall, { borderColor: theme.accentBorder }]}
                resizeMode="contain"
              />
              <Text style={[styles.brandText, { color: theme.textPrimary }]}>Shift</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.headerRightGroup}>
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={() => setShowReportModal(true)}
              accessibilityLabel="Weekly progress report"
            >
              <Ionicons name="bar-chart-outline" size={16} color={theme.accent} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={toggleTheme}
              accessibilityLabel={isDark ? 'Switch to Light Sage theme' : 'Switch to Dark Lavender theme'}
            >
              <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={16} color={theme.accent} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={() => setShowSettingsModal(true)}
              accessibilityLabel="Settings and preferences"
            >
              <Ionicons name="options-outline" size={16} color={theme.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder }]}
              onPress={() => {
                setIsCrisisTriggered(false);
                setShowCrisisModal(true);
              }}
              accessibilityLabel="24/7 helplines"
            >
              <Ionicons name="heart-outline" size={16} color={theme.secondaryAccent} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Calm Living Hero Illustration */}
        <CalmHeroVisual
          headline={stats.totalRescues > 0 ? 'Welcome back.' : 'Take one soft breath.'}
          subline={
            stats.totalRescues > 0
              ? `${stats.totalRescues} friction${stats.totalRescues === 1 ? '' : 's'} broken so far. Start tiny, stop anytime.`
              : 'You only need to begin one tiny step—stop anytime after.'
          }
        />

        {/* Instant Input & Optional Freeze Pill */}
        <View style={[styles.actionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.promptHeaderRow}>
            <Text style={[styles.promptLabel, { color: theme.textPrimary, marginBottom: 0 }]}>
              What are you avoiding?
            </Text>
            <TouchableOpacity
              style={[styles.depthPill, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={() => {
                try {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                } catch {}
                const order: FreezeLevel[] = ['stuck', 'frozen', 'mild'];
                const next = order[(order.indexOf(freezeLevel) + 1) % order.length];
                setFreezeLevel(next);
              }}
              accessibilityLabel="Optional freeze level"
            >
              <Text style={[styles.depthPillText, { color: theme.textSecondary }]}>
                {FREEZE_LEVELS.find((f) => f.id === freezeLevel)?.label} ▾
              </Text>
            </TouchableOpacity>
          </View>

          <TextInput
            ref={inputRef}
            style={[
              styles.promptInput,
              {
                backgroundColor: theme.bg,
                color: theme.textPrimary,
                borderColor: inputHint ? theme.accent : theme.border,
              },
            ]}
            placeholder="e.g. reply to email, open tax bill, start report..."
            placeholderTextColor={theme.textMuted}
            value={promptInput}
            onChangeText={(txt) => {
              setPromptInput(txt);
              if (inputHint && txt.trim()) setInputHint(null);
            }}
            multiline
            numberOfLines={2}
            accessibilityLabel="What are you avoiding"
          />

          {inputHint ? (
            <Text style={[styles.inlineHintText, { color: theme.accent }]}>{inputHint}</Text>
          ) : null}

          {/* Quick-Trigger Chips */}
          <View style={styles.chipsGrid}>
            {quickChips.map((chip, idx) => {
              const selected = promptInput.trim() === chip.prompt;
              return (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.chipPill,
                    { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                    selected && { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                  ]}
                  onPress={() => {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    } catch {}
                    setInputHint(null);
                    setPromptInput(chip.prompt);
                  }}
                >
                  <Ionicons name={chip.icon} size={13} color={theme.accent} />
                  <Text
                    style={[
                      styles.chipText,
                      { color: theme.textPrimary },
                      selected && { color: theme.accent, fontWeight: '700' },
                    ]}
                  >
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScalePressable
            style={[styles.primaryCta, { backgroundColor: theme.accent, shadowColor: theme.accent }]}
            onPress={() => launchRescue(promptInput, 'anchor')}
            accessibilityLabel="Unstick me"
          >
            <Ionicons name="water-outline" size={20} color={theme.accentText} />
            <Text style={[styles.primaryCtaText, { color: theme.accentText }]}>Unstick me</Text>
          </ScalePressable>

          <TouchableOpacity
            style={styles.checklistLink}
            onPress={() => launchRescue(promptInput, 'checklist')}
          >
            <Text style={[styles.checklistLinkText, { color: theme.accent }]}>
              Or split into a 3-step checklist ➔
            </Text>
          </TouchableOpacity>
        </View>

        {/* Brain Offload Queue (Max 3 Slots, Zero Guilt) */}
        <View style={styles.offloadSection}>
          {stuckQueue.length === 0 ? (
            <TouchableOpacity
              style={[styles.offloadEmptyPill, { borderColor: theme.border }]}
              onPress={() => setShowOffloadModal(true)}
            >
              <Ionicons name="add-circle-outline" size={14} color={theme.accent} />
              <Text style={[styles.offloadEmptyText, { color: theme.textMuted }]}>
                Park a looming task for later (0/3 • no due dates)
              </Text>
            </TouchableOpacity>
          ) : (
            <>
              <View style={styles.offloadHeader}>
                <View style={styles.pillRow}>
                  <Ionicons name="layers-outline" size={14} color={theme.textSecondary} />
                  <Text style={[styles.offloadTitle, { color: theme.textSecondary }]}>
                    Parked for later ({stuckQueue.length}/{MAX_STUCK_SLOTS})
                  </Text>
                </View>
                {stuckQueue.length < MAX_STUCK_SLOTS && (
                  <TouchableOpacity style={styles.offloadAddBtn} onPress={() => setShowOffloadModal(true)}>
                    <Text style={[styles.offloadAddLink, { color: theme.accent }]}>+ Park task</Text>
                  </TouchableOpacity>
                )}
              </View>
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
                          ? `Resume after: "${task.lastStep}" ➔`
                          : 'Tap to begin ➔'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.offloadDoneBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
                      onPress={() => handleResolveOffload(task.id)}
                      accessibilityLabel="Mark parked task done"
                    >
                      <Ionicons name="checkmark" size={16} color={theme.accent} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>

        <Text style={[styles.complianceText, { color: theme.textMuted }]}>
          Wellness & focus support tool — not a medical device.
        </Text>
      </ScrollView>

      {/* Verified Government & Global Crisis Modal */}
      <CrisisSupportModal
        visible={showCrisisModal}
        isTriggeredByGuard={isCrisisTriggered}
        onClose={() => setShowCrisisModal(false)}
      />

      {/* Settings & Preferences Modal */}
      <Modal visible={showSettingsModal} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Preferences</Text>
            <Text style={[styles.modalDesc, { color: theme.textSecondary }]}>
              Gentle re-entry reminders and profile tuning.
            </Text>

            <View style={[styles.settingRow, { borderColor: theme.border }]}>
              <View style={styles.settingTextCol}>
                <Text style={[styles.settingTitle, { color: theme.textPrimary }]}>Daily unblock ping</Text>
                <TouchableOpacity onPress={openCustomTimePicker}>
                  <Text style={[styles.settingSub, { color: theme.accent, fontWeight: '600' }]}>
                    {reminder.enabled
                      ? `${formatReminderTime(reminder.hour, reminder.minute)} • Choose time ▾`
                      : `Off (${formatReminderTime(reminder.hour, reminder.minute)}) • Choose time ▾`}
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

            {showTimePicker && (
              <View style={[styles.clockBox, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                <View style={styles.clockPresetRow}>
                  {(['9:30', '14:00', '19:00'] as ReminderPreset[]).map((p) => {
                    const info = REMINDER_PRESET_LABELS[p];
                    return (
                      <TouchableOpacity
                        key={p}
                        style={[styles.clockPresetChip, { backgroundColor: theme.surface, borderColor: theme.border }]}
                        onPress={() => {
                          setDraftAmPm(info.hour >= 12 ? 'PM' : 'AM');
                          setDraftHour12(info.hour % 12 === 0 ? 12 : info.hour % 12);
                          setDraftMinute(info.minute);
                        }}
                      >
                        <Text style={[styles.clockPresetText, { color: theme.textSecondary }]}>{info.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.clockStepperRow}>
                  {/* Hour */}
                  <View style={styles.clockCol}>
                    <TouchableOpacity
                      style={[styles.clockStepBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                      onPress={() => setDraftHour12((h) => (h === 12 ? 1 : h + 1))}
                    >
                      <Ionicons name="chevron-up" size={16} color={theme.textPrimary} />
                    </TouchableOpacity>
                    <Text style={[styles.clockDigit, { color: theme.textPrimary }]}>
                      {String(draftHour12).padStart(2, '0')}
                    </Text>
                    <TouchableOpacity
                      style={[styles.clockStepBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                      onPress={() => setDraftHour12((h) => (h === 1 ? 12 : h - 1))}
                    >
                      <Ionicons name="chevron-down" size={16} color={theme.textPrimary} />
                    </TouchableOpacity>
                  </View>

                  <Text style={[styles.clockColon, { color: theme.textMuted }]}>:</Text>

                  {/* Minute */}
                  <View style={styles.clockCol}>
                    <TouchableOpacity
                      style={[styles.clockStepBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                      onPress={() => setDraftMinute((m) => (m + 1) % 60)}
                    >
                      <Ionicons name="chevron-up" size={16} color={theme.textPrimary} />
                    </TouchableOpacity>
                    <Text style={[styles.clockDigit, { color: theme.textPrimary }]}>
                      {String(draftMinute).padStart(2, '0')}
                    </Text>
                    <TouchableOpacity
                      style={[styles.clockStepBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                      onPress={() => setDraftMinute((m) => (m === 0 ? 59 : m - 1))}
                    >
                      <Ionicons name="chevron-down" size={16} color={theme.textPrimary} />
                    </TouchableOpacity>
                  </View>

                  {/* AM / PM */}
                  <TouchableOpacity
                    style={[styles.amPmBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
                    onPress={() => setDraftAmPm((p) => (p === 'AM' ? 'PM' : 'AM'))}
                  >
                    <Text style={[styles.amPmText, { color: theme.accent }]}>{draftAmPm}</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.clockSaveBtn, { backgroundColor: theme.accent }]}
                  onPress={handleSaveCustomTime}
                >
                  <Text style={[styles.clockSaveText, { color: theme.accentText }]}>
                    Set daily ping for {String(draftHour12).padStart(2, '0')}:{String(draftMinute).padStart(2, '0')} {draftAmPm}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={[styles.settingRow, { borderColor: theme.border }]}>
              <View style={styles.settingTextCol}>
                <Text style={[styles.settingTitle, { color: theme.textPrimary }]}>Pinned shade shortcut</Text>
                <Text style={[styles.settingSub, { color: theme.textMuted }]}>
                  Keep "Frozen? Tap to reset" in notification shade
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

            <TouchableOpacity
              style={[styles.tuneBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
              onPress={() => {
                setShowSettingsModal(false);
                navigation.navigate('OnboardingQuiz');
              }}
            >
              <Ionicons name="sparkles-outline" size={15} color={theme.accent} />
              <Text style={[styles.tuneBtnText, { color: theme.textPrimary }]}>Tune profile / retake quiz</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalSaveBtn, { backgroundColor: theme.accent, flex: 0, marginTop: 14 }]}
              onPress={() => setShowSettingsModal(false)}
            >
              <Text style={[styles.modalSaveBtnText, { color: theme.accentText }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Weekly Friction Report Modal */}
      <Modal visible={showReportModal} transparent animationType="fade">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Momentum report</Text>
            <Text style={[styles.modalDesc, { color: theme.textSecondary }]}>
              Your local progress—proof of movement without guilt.
            </Text>

            <View style={[styles.reportRow, { borderBottomColor: theme.border }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Total rescues</Text>
              <Text style={[styles.reportValue, { color: theme.accent }]}>{stats.totalRescues}</Text>
            </View>
            <View style={[styles.reportRow, { borderBottomColor: theme.border }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Wins this week</Text>
              <Text style={[styles.reportValue, { color: theme.textPrimary }]}>{getWinsThisWeek(stats)}</Text>
            </View>
            <View style={[styles.reportRow, { borderBottomColor: theme.border }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Rescues resolved</Text>
              <Text style={[styles.reportValue, { color: theme.textPrimary }]}>
                {weeklyReport?.resolvedThisWeek ?? 0} / {weeklyReport?.totalThisWeek ?? 0}
              </Text>
            </View>
            <View style={[styles.reportRow, { borderBottomColor: theme.border }]}>
              <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>Peak friction time</Text>
              <Text style={[styles.reportValue, { color: theme.textPrimary }]}>{weeklyReport?.dangerZoneWindow ?? '—'}</Text>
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
            </Text>

            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator>
              {ALL_FUNNEL_EVENTS.map((evName) => (
                <View key={evName} style={[styles.reportRow, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.reportLabel, { color: theme.textSecondary }]}>{evName}</Text>
                  <Text style={[styles.reportValue, { color: theme.textPrimary }]}>{debugCounts?.[evName] ?? 0}</Text>
                </View>
              ))}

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
              No deadlines, no guilt. Shift will remember where you left off.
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
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoSmall: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
  },
  brandText: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionCard: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    marginBottom: 18,
  },
  promptLabel: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  promptHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  depthPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  depthPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  promptInput: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    minHeight: 68,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  inlineHintText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: -6,
    marginBottom: 10,
  },
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 18,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  freezeRow: {
    marginBottom: 14,
  },
  freezeLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  freezePills: {
    flexDirection: 'row',
    gap: 8,
  },
  freezePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  freezePillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  primaryCta: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryCtaText: {
    fontSize: 16,
    fontWeight: '700',
  },
  checklistLink: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingTop: 8,
  },
  checklistLinkText: {
    fontSize: 13,
    fontWeight: '600',
  },
  offloadSection: {
    width: '100%',
    marginBottom: 16,
  },
  offloadHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  offloadTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  offloadAddBtn: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  offloadAddLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  offloadEmptyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  offloadEmptyText: {
    fontSize: 12.5,
  },
  offloadList: {
    gap: 8,
  },
  offloadItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  offloadItemMain: {
    flex: 1,
  },
  offloadItemTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  offloadItemSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  offloadDoneBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  complianceText: {
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 6,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalBox: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  modalInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSaveBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  settingTextCol: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  settingSub: {
    fontSize: 12,
  },
  clockBox: {
    marginTop: 10,
    marginBottom: 4,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  clockPresetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 12,
  },
  clockPresetChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  clockPresetText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  clockStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 12,
  },
  clockCol: {
    alignItems: 'center',
    gap: 4,
  },
  clockStepBtn: {
    width: 44,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clockDigit: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  clockColon: {
    fontSize: 22,
    fontWeight: '700',
  },
  amPmBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginLeft: 4,
  },
  amPmText: {
    fontSize: 14,
    fontWeight: '700',
  },
  clockSaveBtn: {
    height: 40,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clockSaveText: {
    fontSize: 13,
    fontWeight: '700',
  },
  tuneBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  tuneBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  reportRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  reportLabel: {
    fontSize: 13.5,
  },
  reportValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  debugEventLine: {
    fontSize: 11,
    marginTop: 4,
  },
});
