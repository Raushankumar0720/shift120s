// src/screens/AnchorScreen.tsx
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Keyboard,
  Alert,
  ActivityIndicator,
  ScrollView,
  Image,
  Switch,
  AccessibilityInfo,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { AudioAnchor } from '@/components/AudioAnchor';
import { CrisisSupportModal } from '@/components/CrisisSupportModal';
import { generateAtomicStep, generateMicroChecklist } from '@/services/gemini';
import { aiVoiceService } from '@/services/voiceService';
import {
  attachProofToLatestRescue,
  recordRescueCompleted,
  UserRescueStats,
} from '@/services/statsService';
import {
  BreathStyle,
  consumeRescueUse,
  getSubscriptionState,
  PrimaryFriction,
  WorkContext,
} from '@/services/subscriptionService';
import {
  addStuckTask,
  logFrictionEvent,
  recordCoachingSuccess,
  resolveStuckTask,
  updateStuckTaskProgress,
} from '@/services/stuckQueueService';
import { FreezeLevel } from '@/core/types';
import { trackEvent } from '@/services/analytics';
import { checkCrisisIntent } from '@/utils/crisisGuard';
import { useTheme } from '@/theme/ThemeContext';

function getTailoredChips(
  primaryFriction: PrimaryFriction,
  workContext: WorkContext
): Array<{ label: string; icon: keyof typeof Ionicons.glyphMap; prompt: string }> {
  if (primaryFriction === 'comms') {
    return [
      { label: 'Reply to 1 Chat', icon: 'chatbubble-outline', prompt: 'Replying to an overwhelming unread message or chat' },
      { label: 'Quick Phone Call', icon: 'call-outline', prompt: 'Making a dreaded phone call or appointment' },
      { label: '1 Overdue Email', icon: 'mail-outline', prompt: 'Replying to an overwhelming unread email' },
      { label: '2-Min Tidy', icon: 'sparkles-outline', prompt: 'Tidying up my immediate space' },
    ];
  }
  if (primaryFriction === 'chores') {
    return [
      { label: 'Pick Up 2 Items', icon: 'sparkles-outline', prompt: 'Cleaning up a messy room and doing laundry' },
      { label: 'Open 1 Bill', icon: 'document-text-outline', prompt: 'Opening an overdue bill or tax paperwork' },
      { label: 'Quick Phone Call', icon: 'call-outline', prompt: 'Making a dreaded phone call or errand' },
      { label: 'Unread Message', icon: 'mail-outline', prompt: 'Replying to an overdue message' },
    ];
  }
  if (workContext === 'mobile') {
    return [
      { label: 'Outline in Notes', icon: 'create-outline', prompt: 'Starting a dreaded study or work outline on my phone' },
      { label: 'Unread Email', icon: 'mail-outline', prompt: 'Replying to an overwhelming unread email' },
      { label: 'Difficult Call', icon: 'call-outline', prompt: 'Making a dreaded phone call' },
      { label: 'Chores / Mess', icon: 'sparkles-outline', prompt: 'Cleaning up a messy room' },
    ];
  }
  return [
    { label: 'Study / Work Doc', icon: 'document-text-outline', prompt: 'Working on a dreaded report or thesis document' },
    { label: 'Touch 1 Task', icon: 'code-slash-outline', prompt: 'Starting a difficult coding or work task' },
    { label: 'Unread Email', icon: 'mail-outline', prompt: 'Replying to an overwhelming unread email' },
    { label: 'Chores / Mess', icon: 'sparkles-outline', prompt: 'Cleaning up a messy room and doing laundry' },
  ];
}

export default function AnchorScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { theme } = useTheme();
  const entryMode: 'anchor' | 'checklist' = route.params?.entryMode === 'checklist' ? 'checklist' : 'anchor';
  const taskId: string | undefined = route.params?.taskId;
  const initialTaskTitle: string | undefined = route.params?.taskTitle || route.params?.promptText;
  const initialLastStep: string | null | undefined = route.params?.lastStep;
  const freezeLevel: FreezeLevel = route.params?.freezeLevel ?? 'stuck';
  const prefetchedStep: string | undefined = route.params?.prefetchedStep;
  const prefetchedSource: string | undefined = route.params?.prefetchedSource;

  const [prompt, setPrompt] = useState(initialTaskTitle || '');
  const [step, setStep] = useState<string | null>(prefetchedStep || null);
  const [checklist, setChecklist] = useState<Array<{ text: string; done: boolean }>>([]);
  const [stepSource, setStepSource] = useState<string>(prefetchedSource || 'offline_heuristic');
  const [chainCount, setChainCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [updatingMode, setUpdatingMode] = useState<'smaller' | 'next' | null>(null);
  const [shrinkingChecklistIdx, setShrinkingChecklistIdx] = useState<number | null>(null);
  const [showAudio, setShowAudio] = useState(Boolean(prefetchedStep));
  const [flowMinutes, setFlowMinutes] = useState<number | null>(null);
  const [showChecklist, setShowChecklist] = useState(false);
  const [isRescueDone, setIsRescueDone] = useState(false);
  const [completedStats, setCompletedStats] = useState<UserRescueStats | null>(null);
  const [frictionProfile, setFrictionProfile] = useState<string | null>(null);
  const [workContext, setWorkContext] = useState<WorkContext>('hybrid');
  const [breathStyle, setBreathStyle] = useState<BreathStyle>('sigh');
  const [primaryFriction, setPrimaryFriction] = useState<PrimaryFriction>('deep_work');
  const [customNotes, setCustomNotes] = useState<string[]>([]);
  const [lockInMode, setLockInMode] = useState(false);
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const activeSessionRef = useRef(false);
  const completedSessionRef = useRef(false);

  const stepFade = useSharedValue(1);
  const stepTranslateY = useSharedValue(0);
  const cardBreath = useSharedValue(1);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setReduceMotion(enabled))
      .catch(() => {});
  }, []);

  // Gentle card breathing glow (subtle aura pulse without dimming step text)
  useEffect(() => {
    if (reduceMotion) return;
    cardBreath.value = withRepeat(
      withSequence(
        withTiming(0.28, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.75, { duration: 3600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [reduceMotion, cardBreath]);

  // Soft text cross-fade + 8px rise whenever step changes
  useEffect(() => {
    if (!step || reduceMotion) return;
    stepFade.value = 0.2;
    stepTranslateY.value = 8;
    stepFade.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    stepTranslateY.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [step, reduceMotion, stepFade, stepTranslateY]);

  const stepTextAnimStyle = useAnimatedStyle(() => ({
    opacity: stepFade.value,
    transform: [{ translateY: stepTranslateY.value }],
  }));

  const cardBreathAnimStyle = useAnimatedStyle(() => ({
    opacity: cardBreath.value,
  }));

  useEffect(() => {
    activeSessionRef.current = showAudio || showChecklist;
  }, [showAudio, showChecklist]);

  useEffect(() => {
    if (isRescueDone) completedSessionRef.current = true;
  }, [isRescueDone]);

  useEffect(() => {
    return () => {
      if (activeSessionRef.current && !completedSessionRef.current) {
        trackEvent('rescue_abandoned', { stage: 'anchor', mode: entryMode });
      }
    };
  }, [entryMode]);

  // Crisis guard modal state
  const [showCrisisModal, setShowCrisisModal] = useState(false);
  const [isCrisisTriggered, setIsCrisisTriggered] = useState(false);

  useEffect(() => {
    getSubscriptionState().then((sub) => {
      if (sub.frictionProfile) setFrictionProfile(sub.frictionProfile);
      if (sub.workContext) setWorkContext(sub.workContext);
      if (sub.breathStyle) setBreathStyle(sub.breathStyle);
      if (sub.primaryFriction) setPrimaryFriction(sub.primaryFriction);
      if (sub.customNotes) setCustomNotes(sub.customNotes);
      setLockInMode(sub.defaultLockIn);

      // If step was already prefetched by 5s Breath Bridge, skip duplicate fetch
      if (prefetchedStep) {
        trackEvent('step_shown', { mode: 'anchor', source: prefetchedSource || 'proxy', prefetched: true });
        return;
      }

      // If opened without a task prompt, return cleanly to Home input
      if (!initialTaskTitle) {
        navigation.replace('Home', { autoFocus: true });
        return;
      }

      // Auto-launch if promptText / taskTitle was passed directly (e.g. checklist or resume)
      setLoading(true);
        if (entryMode === 'checklist') {
          generateMicroChecklist(initialTaskTitle, {
            frictionProfile: sub.frictionProfile,
            workContext: sub.workContext,
            customNotes: sub.customNotes,
            freezeLevel,
          })
            .then((res) => {
              setChecklist(res.steps.map((text) => ({ text, done: false })));
              setStep(res.steps[0] || initialTaskTitle);
              setStepSource(res.source);
              setShowChecklist(true);
              trackEvent('step_shown', { mode: 'checklist', source: res.source });
            })
            .catch(() => {})
            .finally(() => setLoading(false));
        } else {
          generateAtomicStep(initialTaskTitle, {
            mode: initialLastStep ? 'next' : 'initial',
            previousStep: initialLastStep || undefined,
            frictionProfile: sub.frictionProfile,
            workContext: sub.workContext,
            customNotes: sub.customNotes,
            freezeLevel,
          })
            .then((res) => {
              setStep(res.step);
              setStepSource(res.source);
              setShowAudio(true);
              trackEvent('step_shown', { mode: 'anchor', source: res.source, resumed: Boolean(taskId) });
            })
            .catch(() => {})
            .finally(() => setLoading(false));
        }
    });
  }, [initialTaskTitle, initialLastStep, prefetchedStep, prefetchedSource, entryMode, freezeLevel, taskId, navigation]);

  const handleGenerateWithPrompt = useCallback(
    async (taskText: string) => {
      Keyboard.dismiss();
      const cleanPrompt = taskText.trim();
      if (!cleanPrompt) {
        Alert.alert('Action Needed', 'Please type or select what you are avoiding.');
        return;
      }

      // 1. Mandatory Crisis Keyword Interception Guard
      const crisisCheck = checkCrisisIntent(cleanPrompt);
      if (crisisCheck.isCrisis) {
        setIsCrisisTriggered(true);
        setShowCrisisModal(true);
        return;
      }

      setLoading(true);
      try {
        if (entryMode === 'checklist') {
          const res = await generateMicroChecklist(cleanPrompt, {
            frictionProfile,
            workContext,
            customNotes,
          });
          trackEvent('step_shown', { mode: 'checklist', source: res.source });
          setChecklist(res.steps.map((text) => ({ text, done: false })));
          setStep(res.steps[0] || cleanPrompt);
          setStepSource(res.source);
          setIsRescueDone(false);
          setShowChecklist(true);
        } else {
          const res = await generateAtomicStep(cleanPrompt, {
            mode: 'initial',
            frictionProfile,
            workContext,
            customNotes,
            freezeLevel,
          });
          trackEvent('step_shown', { mode: 'anchor', source: res.source });
          setStep(res.step);
          setStepSource(res.source);
          setIsRescueDone(false);
          setShowAudio(true);
        }
      } catch (e) {
        console.error(e);
        Alert.alert('Temporary Delay', 'Take a breath and try again.');
      } finally {
        setLoading(false);
      }
    },
    [entryMode, frictionProfile, workContext, customNotes]
  );

  const handleToggleChecklistItem = (idx: number) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    setChecklist((prev) => {
      const next = prev.map((item, i) => (i === idx ? { ...item, done: !item.done } : item));
      if (next[idx]?.done) {
        trackEvent('step_accepted', { mode: 'checklist', itemIndex: idx });
      }
      return next;
    });
  };

  const handleShrinkChecklistItem = async (idx: number) => {
    const target = checklist[idx];
    if (!target) return;
    setShrinkingChecklistIdx(idx);
    try {
      const res = await generateAtomicStep(prompt.trim() || target.text, {
        mode: 'smaller',
        previousStep: target.text,
        frictionProfile,
        workContext,
        customNotes,
      });
      setChecklist((prev) =>
        prev.map((item, i) => (i === idx ? { text: res.step, done: false } : item))
      );
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}
    } catch (e) {
      console.warn(e);
    } finally {
      setShrinkingChecklistIdx(null);
    }
  };

  const handleRefineStep = useCallback(
    async (mode: 'smaller' | 'next') => {
      const basePrompt = prompt.trim() || step || 'current task';
      setUpdatingMode(mode);
      if (mode === 'next') {
        trackEvent('step_accepted', { mode: 'anchor', action: 'next_step' });
      }
      try {
        const res = await generateAtomicStep(basePrompt, {
          mode,
          previousStep: step,
          frictionProfile,
          workContext,
          customNotes,
          freezeLevel,
        });
        setStep(res.step);
        setStepSource(res.source);
        if (mode === 'next') {
          setChainCount((c) => c + 1);
        }
        try {
          Haptics.impactAsync(
            mode === 'next' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium
          );
        } catch {}
      } catch (e) {
        console.error(e);
      } finally {
        setUpdatingMode(null);
      }
    },
    [prompt, step, frictionProfile, workContext, customNotes, freezeLevel]
  );

  const handleParkForLater = useCallback(async () => {
    const title = prompt.trim() || step || 'Parked task';
    if (taskId) {
      if (step) await updateStuckTaskProgress(taskId, step);
    } else {
      const res = await addStuckTask(title);
      const parked = res.queue.find((t) => t.title.toLowerCase() === title.toLowerCase()) || res.queue[0];
      if (res.added && parked && step) {
        await updateStuckTaskProgress(parked.id, step);
      }
    }
    navigation.navigate('Home');
  }, [prompt, step, taskId, navigation]);

  const handleFinish = useCallback(async () => {
    aiVoiceService.stop();
    // Record breakthrough in local stats and consume weekly rescue only on completion
    const completedLabel =
      entryMode === 'checklist' && checklist.length > 0
        ? checklist.find((c) => c.done)?.text || checklist[0].text
        : step;
    const updatedStats = await recordRescueCompleted(completedLabel);
    await consumeRescueUse();

    const now = new Date();
    const taskTitleForLog = prompt.trim() || completedLabel || 'Rescue session';
    await logFrictionEvent({
      timestamp: now.getTime(),
      hour: now.getHours(),
      breathStyle,
      taskTitle: taskTitleForLog,
      resolved: true,
    });
    await recordCoachingSuccess(taskTitleForLog, breathStyle);
    completedSessionRef.current = true;
    trackEvent('step_accepted', { mode: entryMode, action: 'completed_step' });
    trackEvent('anchor_completed', { mode: entryMode });

    if (taskId && completedLabel) {
      await updateStuckTaskProgress(taskId, completedLabel);
    }

    setCompletedStats(updatedStats);
    setProofUri(null);
    setShowAudio(false);
    setShowChecklist(false);
    setIsRescueDone(true);
  }, [step, entryMode, checklist, breathStyle, prompt, taskId]);

  const handleSnapProof = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera Permission', 'Allow camera access to snap a quick proof photo of your progress.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.4,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets && result.assets[0]?.uri) {
        const uri = result.assets[0].uri;
        setProofUri(uri);
        const updated = await attachProofToLatestRescue(uri);
        setCompletedStats(updated);
      }
    } catch (e) {
      console.warn('[AnchorScreen] Camera error:', e);
      Alert.alert('Camera Unavailable', 'Could not open camera on this device.');
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      {/* Top Header Row */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={[styles.backHomeBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
          onPress={() => {
            aiVoiceService.stop();
            navigation.navigate('Home');
          }}
          accessibilityLabel="Back to home"
        >
          <Ionicons name="chevron-back" size={16} color={theme.textSecondary} />
          <Text style={[styles.backHomeBtnText, { color: theme.textSecondary }]}>Home</Text>
        </TouchableOpacity>
      </View>

      {isRescueDone ? (
        <ScrollView contentContainerStyle={styles.celebrationCard} showsVerticalScrollIndicator={false}>
          <View style={[styles.celebrationIconCircle, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
            <Ionicons name="flash" size={28} color={theme.accent} />
          </View>
          <Text style={[styles.celebrationEyebrow, { color: theme.accent }]}>
            {chainCount > 0 ? `${chainCount + 1} micro-steps completed` : 'Focus session complete'}
          </Text>
          <Text style={[styles.celebrationTitle, { color: theme.textPrimary }]}>Momentum unlocked!</Text>
          {step ? (
            <View style={[styles.completedStepBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.completedStepLabel, { color: theme.textMuted }]}>Completed micro-step</Text>
              <Text style={[styles.completedStepText, { color: theme.textPrimary }]}>"{step}"</Text>
            </View>
          ) : null}
          <View style={styles.celebrationStatsRow}>
            <View style={[styles.celebrationStat, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.celebrationStatNum, { color: theme.accent }]}>{completedStats?.totalRescues ?? 1}</Text>
              <Text style={[styles.celebrationStatLbl, { color: theme.textMuted }]}>Total rescues</Text>
            </View>
            <View style={[styles.celebrationStat, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.celebrationStatNum, { color: theme.accent }]}>
                {entryMode === 'checklist'
                  ? checklist.filter((c) => c.done).length || checklist.length || 1
                  : chainCount + 1}
              </Text>
              <Text style={[styles.celebrationStatLbl, { color: theme.textMuted }]}>Steps done</Text>
            </View>
          </View>

          {proofUri ? (
            <View style={[styles.proofPreviewBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
              <Image source={{ uri: proofUri }} style={styles.proofPreviewImg} />
              <View style={styles.inlineIconRow}>
                <Ionicons name="checkmark-circle-outline" size={16} color={theme.accent} />
                <Text style={[styles.proofSavedText, { color: theme.accent }]}>Proof logged to your gallery</Text>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.snapProofBtn, { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder }]}
              onPress={handleSnapProof}
            >
              <View style={styles.inlineIconRow}>
                <Ionicons name="camera-outline" size={16} color={theme.secondaryAccent} />
                <Text style={[styles.snapProofBtnText, { color: theme.secondaryAccent }]}>Snap 1-second proof photo</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Stay in Flow Gentle Sprint */}
          <View style={[styles.flowPromptBox, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}>
            <Text style={[styles.flowPromptLabel, { color: theme.textMuted }]}>Keep the momentum going?</Text>
            <View style={styles.flowButtonsRow}>
              <TouchableOpacity
                style={[styles.flowSprintBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
                onPress={() => {
                  setFlowMinutes(10);
                  setIsRescueDone(false);
                  setShowAudio(true);
                }}
              >
                <View style={styles.inlineIconRow}>
                  <Ionicons name="water-outline" size={14} color={theme.accent} />
                  <Text style={[styles.flowSprintBtnText, { color: theme.accent }]}>10m gentle flow</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.flowSprintBtn, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}
                onPress={() => {
                  setFlowMinutes(25);
                  setIsRescueDone(false);
                  setShowAudio(true);
                }}
              >
                <View style={styles.inlineIconRow}>
                  <Ionicons name="headset-outline" size={14} color={theme.accent} />
                  <Text style={[styles.flowSprintBtnText, { color: theme.accent }]}>25m deep flow</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {taskId ? (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.accent }]}
              onPress={async () => {
                await resolveStuckTask(taskId);
                setPrompt('');
                setStep(null);
                setProofUri(null);
                setIsRescueDone(false);
                navigation.navigate('Home');
              }}
            >
              <View style={styles.inlineIconRow}>
                <Ionicons name="checkmark-outline" size={16} color={theme.accentText} />
                <Text style={[styles.buttonText, { color: theme.accentText }]}>Mark task finished (free slot)</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.accent }]}
              onPress={() => {
                setPrompt('');
                setStep(null);
                setProofUri(null);
                setChainCount(0);
                completedSessionRef.current = false;
                setIsRescueDone(false);
                navigation.navigate('Home');
              }}
            >
              <View style={styles.inlineIconRow}>
                <Text style={[styles.buttonText, { color: theme.accentText }]}>Start another task</Text>
                <Ionicons name="arrow-forward" size={16} color={theme.accentText} />
              </View>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.secondaryDoneBtn, { backgroundColor: theme.surfaceSoft, borderColor: theme.border }]}
            onPress={() => {
              setPrompt('');
              setStep(null);
              setProofUri(null);
              setIsRescueDone(false);
              navigation.navigate('Home');
            }}
          >
            <View style={styles.inlineIconRow}>
              <Ionicons
                name={taskId ? 'bookmark-outline' : 'home-outline'}
                size={15}
                color={theme.textSecondary}
              />
              <Text style={[styles.secondaryDoneBtnText, { color: theme.textSecondary }]}>
                {taskId ? 'Keep in queue (save progress)' : 'Back to home'}
              </Text>
            </View>
          </TouchableOpacity>
        </ScrollView>
      ) : showChecklist ? (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={[styles.stepBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
            <View style={styles.inlineIconRow}>
              <Ionicons name="sparkles-outline" size={13} color={theme.accent} />
              <Text style={[styles.stepBadgeText, { color: theme.accent }]}>
                {stepSource === 'gemini' || stepSource === 'proxy'
                  ? 'Focused 3-step path'
                  : '3 tiny steps'}
              </Text>
            </View>
          </View>
          <Text style={[styles.checklistHeading, { color: theme.textPrimary }]}>Tap each tiny step as you do it:</Text>

          <View style={styles.checklistContainer}>
            {checklist.map((item, idx) => (
              <View
                key={idx}
                style={[
                  styles.checklistCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  item.done && { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder },
                ]}
              >
                <TouchableOpacity
                  style={styles.checklistMainTap}
                  onPress={() => handleToggleChecklistItem(idx)}
                >
                  <View
                    style={[
                      styles.checkbox,
                      { backgroundColor: theme.surfaceSoft, borderColor: theme.border },
                      item.done && { backgroundColor: theme.accent, borderColor: theme.accent },
                    ]}
                  >
                    {item.done ? (
                      <Ionicons name="checkmark" size={14} color={theme.accentText} />
                    ) : (
                      <Text style={[styles.checkboxMark, { color: theme.textMuted }]}>{idx + 1}</Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.checklistText,
                      { color: theme.textPrimary },
                      item.done && { color: theme.textMuted, textDecorationLine: 'line-through' },
                    ]}
                  >
                    {item.text}
                  </Text>
                </TouchableOpacity>

                {!item.done && (
                  <TouchableOpacity
                    style={[styles.shrinkMiniBtn, { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder }]}
                    onPress={() => handleShrinkChecklistItem(idx)}
                    disabled={shrinkingChecklistIdx !== null}
                  >
                    {shrinkingChecklistIdx === idx ? (
                      <ActivityIndicator size="small" color={theme.secondaryAccent} />
                    ) : (
                      <View style={styles.inlineIconRow}>
                        <Ionicons name="contract-outline" size={12} color={theme.secondaryAccent} />
                        <Text style={[styles.shrinkMiniBtnText, { color: theme.secondaryAccent }]}>Shrink</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>

          <TouchableOpacity style={[styles.button, { backgroundColor: theme.accent }]} onPress={handleFinish}>
            <View style={styles.inlineIconRow}>
              <Ionicons name="checkmark-outline" size={16} color={theme.accentText} />
              <Text style={[styles.buttonText, { color: theme.accentText }]}>Finish & log win</Text>
              <Ionicons name="arrow-forward" size={16} color={theme.accentText} />
            </View>
          </TouchableOpacity>
        </ScrollView>
      ) : !showAudio && loading && initialTaskTitle ? (
        <View style={[styles.celebrationCard, { flex: 1, justifyContent: 'center' }]}>
          <ActivityIndicator size="large" color={theme.accent} />
          <Text style={[styles.hint, { color: theme.textSecondary, marginTop: 14 }]}>
            {entryMode === 'checklist' ? 'Splitting into 3 tiny steps…' : 'Preparing your tiny step…'}
          </Text>
        </View>
      ) : !showAudio ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.inputCard}>
            <Text style={[styles.eyebrow, { color: theme.accent }]}>
              {entryMode === 'checklist'
                ? 'Instant micro-steps • 3-step breakdown'
                : 'Step 2 of 2 • Tiny next action'}
            </Text>
            <Text style={[styles.title, { color: theme.textPrimary }]}>What are you avoiding right now?</Text>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              {entryMode === 'checklist'
                ? 'Type what is blocking you or tap a quick chip. We will split it into 3 zero-friction steps.'
                : 'Type the raw truth or tap a quick chip. We will shrink it into one tiny 2-minute physical movement.'}
            </Text>

            {/* Quick-Trigger Paralysis Chips */}
            <View style={styles.chipsSection}>
              <Text style={[styles.chipsLabel, { color: theme.textMuted }]}>Tailored quick select:</Text>
              <View style={styles.chipsGrid}>
                {getTailoredChips(primaryFriction, workContext).map((chip, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.chipPill, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={() => {
                      setPrompt(chip.prompt);
                      handleGenerateWithPrompt(chip.prompt);
                    }}
                  >
                    <View style={styles.inlineIconRow}>
                      <Ionicons name={chip.icon} size={14} color={theme.accent} />
                      <Text style={[styles.chipPillText, { color: theme.textPrimary }]}>{chip.label}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Input Box */}
            <View style={styles.inputWrapper}>
              <TextInput
                style={[styles.input, { backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.border }]}
                placeholder="Or type here: e.g. opening overdue tax bill, sending email..."
                placeholderTextColor={theme.textMuted}
                value={prompt}
                onChangeText={setPrompt}
                multiline
                numberOfLines={3}
                accessibilityLabel="Avoidance prompt input"
              />
            </View>

            {/* Opt-In Lock-In Mode Toggle (only for 100s audio anchor mode) */}
            {entryMode === 'anchor' && (
              <View style={[styles.lockInRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.lockInTextCol}>
                  <View style={styles.inlineIconRow}>
                    <Ionicons name="lock-closed-outline" size={14} color={theme.textPrimary} />
                    <Text style={[styles.lockInTitle, { color: theme.textPrimary }]}>Lock-in mode (optional)</Text>
                  </View>
                  <Text style={[styles.lockInSub, { color: theme.textMuted }]}>Ping me if I tab out before finishing</Text>
                </View>
                <Switch
                  value={lockInMode}
                  onValueChange={setLockInMode}
                  trackColor={{ false: theme.border, true: theme.accentBorder }}
                  thumbColor={lockInMode ? theme.accent : theme.textMuted}
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.accent, shadowColor: theme.accent }, loading && styles.buttonDisabled]}
              onPress={() => handleGenerateWithPrompt(prompt)}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={theme.accentText} />
              ) : (
                <Text style={[styles.buttonText, { color: theme.accentText }]}>
                  {entryMode === 'checklist' ? 'Build 3-step checklist ➔' : 'Shrink into 1 step ➔'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.executionCard} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Top & Center Zone: Calm Single-Step Focus */}
          <View style={styles.stepFocusZone}>
            <View style={[styles.stepBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
              <Text style={[styles.stepBadgeText, { color: theme.accent }]}>
                Step {chainCount + 1} •{' '}
                {stepSource === 'gemini' || stepSource === 'proxy'
                  ? 'Focused micro-step'
                  : 'Gentle first step'}
              </Text>
            </View>

            <View style={[styles.stepHeroCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.stepHeroGlowBorder,
                  { borderColor: theme.accent },
                  cardBreathAnimStyle,
                ]}
              />
              <Animated.View style={stepTextAnimStyle}>
                <Text style={[styles.step, { color: theme.textPrimary }]}>{step}</Text>
              </Animated.View>
              <Text style={[styles.stepPermissionHint, { color: theme.textMuted }]}>
                Just this one movement — stop anytime after.
              </Text>
            </View>
          </View>

          {/* Bottom Zone: Quiet Timer & Thumb-Friendly Actions */}
          <AudioAnchor
            onFinish={() => {
              if (flowMinutes) {
                setFlowMinutes(null);
                setShowAudio(false);
                setIsRescueDone(true);
              } else {
                handleFinish();
              }
            }}
            onShrinkSmaller={flowMinutes ? undefined : () => handleRefineStep('smaller')}
            onNextStep={flowMinutes ? undefined : () => handleRefineStep('next')}
            onPark={flowMinutes ? undefined : handleParkForLater}
            updatingMode={updatingMode}
            microStep={step}
            lockInMode={lockInMode}
            taskPrompt={prompt}
            durationSeconds={flowMinutes ? flowMinutes * 60 : 100}
            isFlowMode={Boolean(flowMinutes)}
            countUpMode={!flowMinutes}
            chainCount={chainCount}
          />
        </ScrollView>
      )}

      {/* Verified Government & Global Crisis Modal */}
      <CrisisSupportModal
        visible={showCrisisModal}
        isTriggeredByGuard={isCrisisTriggered}
        onClose={() => setShowCrisisModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#08090C',
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  inlineIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  celebrationIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  topBar: {
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
    marginBottom: 10,
  },
  backHomeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  backHomeBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  crisisHeaderBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  crisisHeaderBtnText: {
    color: '#A5B4FC',
    fontSize: 11,
    fontWeight: '700',
  },
  scrollContent: {
    paddingTop: 10,
    paddingBottom: 40,
    alignItems: 'center',
  },
  inputCard: {
    width: '100%',
    alignItems: 'center',
  },
  eyebrow: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  title: {
    color: '#F9FAFB',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  hint: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  chipsSection: {
    width: '100%',
    marginBottom: 16,
  },
  chipsLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
  },
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipPill: {
    backgroundColor: '#141824',
    borderWidth: 1,
    borderColor: '#242D40',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  chipPillText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  inputWrapper: {
    width: '100%',
    marginBottom: 20,
  },
  input: {
    width: '100%',
    minHeight: 88,
    backgroundColor: '#121622',
    color: '#F9FAFB',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#232C3D',
    textAlignVertical: 'top',
  },
  micBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: '#1E2536',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  micBtnActive: {
    backgroundColor: '#EF4444',
  },
  micBtnText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  button: {
    backgroundColor: '#2DD4BF',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#08090C',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  executionCard: {
    flexGrow: 1,
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 20,
  },
  stepFocusZone: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  stepHeroCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingVertical: 28,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  stepHeroGlowBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    borderWidth: 1.5,
  },
  stepPermissionHint: {
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 14,
  },
  celebrationCard: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 20,
  },
  celebrationEmoji: {
    fontSize: 44,
    marginBottom: 8,
  },
  celebrationEyebrow: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  celebrationTitle: {
    color: '#F9FAFB',
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 18,
    textAlign: 'center',
  },
  completedStepBox: {
    width: '100%',
    backgroundColor: '#121622',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.3)',
    marginBottom: 20,
    alignItems: 'center',
  },
  completedStepLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  completedStepText: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
  },
  celebrationStatsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
    width: '100%',
  },
  celebrationStat: {
    flex: 1,
    backgroundColor: '#111522',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E2536',
  },
  celebrationStatNum: {
    color: '#2DD4BF',
    fontSize: 22,
    fontWeight: '800',
  },
  celebrationStatLbl: {
    color: '#64748B',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 4,
  },
  secondaryDoneBtn: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  secondaryDoneBtnText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  lockInRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111522',
    borderWidth: 1,
    borderColor: '#1E2536',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  lockInTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  lockInTitle: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
  },
  lockInSub: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  snapProofBtn: {
    width: '100%',
    backgroundColor: 'rgba(99, 102, 241, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.45)',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  snapProofBtnText: {
    color: '#A5B4FC',
    fontSize: 14,
    fontWeight: '700',
  },
  proofPreviewBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121622',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    marginBottom: 14,
    gap: 12,
  },
  proofPreviewImg: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  proofSavedText: {
    color: '#2DD4BF',
    fontSize: 13,
    fontWeight: '700',
  },
  flowPromptBox: {
    width: '100%',
    marginBottom: 14,
  },
  flowPromptLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
    textAlign: 'center',
  },
  flowButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flowSprintBtn: {
    flex: 1,
    backgroundColor: 'rgba(45, 212, 191, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  flowSprintBtnText: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '700',
  },
  checklistHeading: {
    color: '#F9FAFB',
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 18,
  },
  checklistContainer: {
    width: '100%',
    gap: 12,
    marginBottom: 22,
  },
  checklistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121622',
    borderWidth: 1.5,
    borderColor: '#232C3D',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 10,
  },
  checklistCardDone: {
    backgroundColor: 'rgba(45, 212, 191, 0.08)',
    borderColor: 'rgba(45, 212, 191, 0.4)',
  },
  checklistMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1B2335',
    borderWidth: 1,
    borderColor: '#2DD4BF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#2DD4BF',
  },
  checkboxMark: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '800',
  },
  checkboxMarkChecked: {
    color: '#08090C',
  },
  checklistText: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    lineHeight: 20,
  },
  checklistTextDone: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  shrinkMiniBtn: {
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  shrinkMiniBtnText: {
    color: '#FCD34D',
    fontSize: 11,
    fontWeight: '700',
  },
  stepBadge: {
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.35)',
  },
  stepBadgeText: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  step: {
    color: '#F9FAFB',
    fontFamily: 'Lexend_600SemiBold',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 31,
    marginBottom: 0,
    paddingHorizontal: 6,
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
    padding: 24,
    borderWidth: 1,
    borderColor: '#262F42',
  },
  modalTitle: {
    color: '#F9FAFB',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  modalDesc: {
    color: '#9CA3AF',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: '#181E2E',
    color: '#F9FAFB',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A354A',
    marginBottom: 16,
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
});
