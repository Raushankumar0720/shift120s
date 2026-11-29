// src/screens/OnboardingQuizScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  TextInput,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { completeOnboarding, WorkContext, BreathStyle, PrimaryFriction } from '@/services/subscriptionService';
import { useTheme } from '@/theme/ThemeContext';

const { width } = Dimensions.get('window');

interface QuizOption {
  text: string;
  score: number;
  contextValue?: WorkContext;
  breathValue?: BreathStyle;
  lockInValue?: boolean;
  frictionValue?: PrimaryFriction;
  subtitle?: string;
}

interface QuizQuestion {
  id: number;
  category: string;
  question: string | ((ctx: WorkContext) => string);
  options: QuizOption[] | ((ctx: WorkContext) => QuizOption[]);
  allowOther?: boolean;
  otherPlaceholder?: string;
}

const CONTEXT_LABELS: Record<WorkContext, { label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  mobile: { label: 'Mobile-First Rescues', icon: 'phone-portrait-outline' },
  laptop: { label: 'Laptop-First Rescues', icon: 'laptop-outline' },
  hybrid: { label: 'Phone + Laptop Rescues', icon: 'sync-outline' },
};

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    category: 'YOUR SETUP',
    question: 'Where does task paralysis hit you most?',
    allowOther: true,
    otherPlaceholder: 'e.g., iPad, studio desk, kitchen, paperwork...',
    options: [
      {
        text: 'Mostly on my phone',
        subtitle: 'Scrolling loops, overdue chats, calls, or life admin',
        score: 0,
        contextValue: 'mobile',
      },
      {
        text: 'Mostly on a laptop or desktop',
        subtitle: 'Browser tabs, docs, studying, coding, or work emails',
        score: 0,
        contextValue: 'laptop',
      },
      {
        text: 'Both phone and laptop',
        subtitle: 'Switching between screens or getting pulled into my phone',
        score: 0,
        contextValue: 'hybrid',
      },
    ],
  },
  {
    id: 2,
    category: 'FREEZE TRIGGER',
    question: 'When you know you need to start something important, what happens first?',
    allowOther: true,
    otherPlaceholder: 'e.g., I over-research, grab snacks, feel sleepy...',
    options: [
      { text: 'I pick up my phone or switch to another app/feed', score: 12 },
      { text: 'I freeze and stare blankly without moving', score: 15 },
      { text: 'I do tiny, low-priority chores to delay', score: 10 },
    ],
  },
  {
    id: 3,
    category: 'MENTAL LOAD',
    question: (ctx) =>
      ctx === 'mobile'
        ? 'How many unread chats, open apps, or notifications are sitting on your phone?'
        : ctx === 'laptop'
        ? 'How many browser tabs or open windows are sitting on your screen right now?'
        : 'How much unfinished clutter is open across your phone, tabs, and desk?',
    options: (ctx) =>
      ctx === 'mobile'
        ? [
            { text: '1 to 5 unread items (manageable)', score: 5 },
            { text: '6 to 15 apps or chats piling up', score: 10 },
            { text: '15+ notifications & half-finished threads', score: 15 },
          ]
        : ctx === 'laptop'
        ? [
            { text: '1 to 5 tabs (tidy)', score: 5 },
            { text: '6 to 15 tabs (getting cluttered)', score: 10 },
            { text: '15+ tabs (pure visual overwhelm)', score: 15 },
          ]
        : [
            { text: '1 to 5 open items (manageable)', score: 5 },
            { text: '6 to 15 tabs, chats, or tasks', score: 10 },
            { text: '15+ tabs, pings, and half-started things', score: 15 },
          ],
  },
  {
    id: 4,
    category: 'BODY SIGNAL',
    question: 'Where do you physically feel task resistance in your body?',
    allowOther: true,
    otherPlaceholder: 'e.g., jaw clenching, stomach knot, numbness...',
    options: [
      { text: 'Tight chest, shallow breathing, or hunched shoulders', score: 12, breathValue: 'sigh' },
      { text: 'Heavy, foggy, or exhausted feeling in the head', score: 15, breathValue: 'energize' },
      { text: 'Restless legs or impulsive fidgeting', score: 10, breathValue: 'grounding' },
    ],
  },
  {
    id: 5,
    category: 'SCROLL TRAP',
    question: 'How often does "I’ll do it in 10 minutes" turn into 2 hours of scrolling?',
    options: [
      { text: 'Almost every single day', score: 15, lockInValue: true },
      { text: '3 to 4 times a week', score: 10, lockInValue: false },
      { text: 'Occasionally when I’m burned out', score: 5, lockInValue: false },
    ],
  },
  {
    id: 6,
    category: 'SYSTEM FIT',
    question: 'What happens when you use standard to-do lists or streak apps?',
    allowOther: true,
    otherPlaceholder: 'e.g., I ignore notifications, feel overwhelmed by overdue badges...',
    options: [
      { text: 'Missing one day triggers guilt and makes me abandon it', score: 15 },
      { text: 'I spend all my energy endlessly organizing the list', score: 12 },
      { text: 'They work okay, but do nothing when I am frozen', score: 8 },
    ],
  },
  {
    id: 7,
    category: 'PRIMARY FRICTION',
    question: 'Which task triggers the biggest freeze response for you?',
    allowOther: true,
    otherPlaceholder: 'e.g., job applications, coding, creative art, gym...',
    options: [
      { text: 'Overdue emails, messages, or phone calls', score: 12, frictionValue: 'comms' },
      { text: 'Focused work, studying, or creative projects', score: 15, frictionValue: 'deep_work' },
      { text: 'Physical chores, bills, errands, or paperwork', score: 10, frictionValue: 'chores' },
    ],
  },
  {
    id: 8,
    category: 'YOUR GOAL',
    question: 'What is your main goal right now?',
    allowOther: true,
    otherPlaceholder: 'e.g., finish my thesis, reply to clients, feel calm...',
    options: [
      { text: 'Break doomscrolling loops without self-blame', score: 15 },
      { text: 'Stop burning out before my day even begins', score: 12 },
      { text: 'Build calm, effortless daily momentum', score: 10 },
    ],
  },
];

export default function OnboardingQuizScreen() {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const [currentStep, setCurrentStep] = useState(0);
  const [scoreHistory, setScoreHistory] = useState<number[]>([]);
  const [workContext, setWorkContext] = useState<WorkContext>('hybrid');
  const [breathStyle, setBreathStyle] = useState<BreathStyle>('sigh');
  const [defaultLockIn, setDefaultLockIn] = useState(false);
  const [primaryFriction, setPrimaryFriction] = useState<PrimaryFriction>('deep_work');
  const [customNotes, setCustomNotes] = useState<string[]>([]);
  const [otherSelected, setOtherSelected] = useState(false);
  const [otherText, setOtherText] = useState('');
  const [isCompleted, setIsCompleted] = useState(false);
  const [resultScore, setResultScore] = useState(84);
  const [resultProfile, setResultProfile] = useState('High Initiation Resistance (Freeze Dominant)');

  const advanceStep = (
    addedScore: number,
    nextContext: WorkContext,
    nextBreath: BreathStyle,
    nextLockIn: boolean,
    nextFriction: PrimaryFriction,
    nextNotes: string[]
  ) => {
    setOtherSelected(false);
    setOtherText('');
    Keyboard.dismiss();

    const nextHistory = [...scoreHistory, addedScore];
    setScoreHistory(nextHistory);

    if (currentStep < QUIZ_QUESTIONS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      const totalScore = nextHistory.reduce((sum, s) => sum + s, 0);
      const normalizedScore = Math.min(96, Math.max(45, Math.round((totalScore / 105) * 100)));
      const profile =
        normalizedScore >= 82
          ? 'High Initiation Resistance (Freeze Dominant)'
          : normalizedScore >= 68
          ? 'Chronic Friction (Overwhelm Dominant)'
          : 'Moderate Task Inertia (Distraction Dominant)';

      setResultScore(normalizedScore);
      setResultProfile(profile);

      completeOnboarding(
        normalizedScore,
        profile,
        nextContext,
        nextBreath,
        nextLockIn,
        nextFriction,
        nextNotes
      ).then(() => {
        setIsCompleted(true);
      });
    }
  };

  const handleSelectOption = (option: QuizOption) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}

    const nextContext = option.contextValue ?? workContext;
    const nextBreath = option.breathValue ?? breathStyle;
    const nextLockIn = option.lockInValue !== undefined ? option.lockInValue : defaultLockIn;
    const nextFriction = option.frictionValue ?? primaryFriction;

    if (option.contextValue) setWorkContext(option.contextValue);
    if (option.breathValue) setBreathStyle(option.breathValue);
    if (option.lockInValue !== undefined) setDefaultLockIn(option.lockInValue);
    if (option.frictionValue) setPrimaryFriction(option.frictionValue);

    advanceStep(option.score, nextContext, nextBreath, nextLockIn, nextFriction, customNotes);
  };

  const handleSubmitOther = () => {
    const trimmed = otherText.trim();
    const nextNotes = trimmed
      ? [...customNotes, `${QUIZ_QUESTIONS[currentStep].category}: ${trimmed}`]
      : customNotes;
    setCustomNotes(nextNotes);
    const defaultScore = currentStep === 0 ? 0 : 12;
    advanceStep(defaultScore, workContext, breathStyle, defaultLockIn, primaryFriction, nextNotes);
  };

  const handleBack = () => {
    if (currentStep === 0) return;
    setOtherSelected(false);
    setOtherText('');
    setScoreHistory((prev) => prev.slice(0, -1));
    setCurrentStep(currentStep - 1);
  };

  const progressPercent = Math.round(((currentStep + 1) / QUIZ_QUESTIONS.length) * 100);

  if (isCompleted) {
    const resistanceLevel =
      resultScore >= 82 ? 'HIGH RESISTANCE' : resultScore >= 68 ? 'ELEVATED FRICTION' : 'MODERATE INERTIA';

    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
        <StatusBar style={theme.statusBar} />
        <View style={styles.resultContainer}>
          <View style={[styles.resultBadge, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
            <Text style={[styles.resultBadgeText, { color: theme.accent }]}>Behavioral profile ready</Text>
          </View>

          {/* Animated Friction Gauge Card */}
          <View style={[styles.gaugeCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.gaugeTitle, { color: theme.textSecondary }]}>Behavioral friction index</Text>
            <View style={[styles.scoreCircle, { backgroundColor: theme.surfaceSoft, borderColor: theme.accent, shadowColor: theme.accent }]}>
              <Text style={[styles.scoreNumber, { color: theme.textPrimary }]}>{resultScore}%</Text>
              <Text style={[styles.scoreSub, { color: theme.accent }]}>{resistanceLevel}</Text>
            </View>
            <Text style={[styles.profileTag, { color: theme.textPrimary }]}>
              Profile: {resultProfile}
            </Text>
            <View style={[styles.contextBadge, { backgroundColor: theme.secondarySoft, borderColor: theme.secondaryBorder }]}>
              <Ionicons name={CONTEXT_LABELS[workContext].icon} size={13} color={theme.secondaryAccent} />
              <Text style={[styles.contextBadgeText, { color: theme.secondaryAccent }]}>
                Calibrated for {CONTEXT_LABELS[workContext].label}
              </Text>
            </View>
          </View>

          {/* Custom Protocol Summary */}
          <View style={[styles.insightBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.insightHeadline, { color: theme.textPrimary }]}>
              Your Shift protocol (configured from your answers):
            </Text>
            <Text style={[styles.insightBody, { color: theme.textSecondary }]}>
              • Reset: {breathStyle === 'sigh' ? 'Double Physiological Sigh (chest release)' : breathStyle === 'energize' ? 'Alertness Breath (fog clearing)' : '4-2-4-2 Box Grounding (restless calm)'}{'\n'}
              • Anti-scroll guard: {defaultLockIn ? 'Lock-in mode auto-on' : 'Gentle mode (lock-in optional)'}{'\n'}
              • Quick triggers: Tailored for {primaryFriction === 'comms' ? 'chats, emails & calls' : primaryFriction === 'chores' ? 'chores, bills & admin' : 'focused work & study'}
            </Text>
            <Text style={[styles.insightCallout, { color: theme.accent }]}>
              Try your calibrated 120-second reset free right now.
            </Text>
          </View>

          <Text style={[styles.disclaimerText, { color: theme.textMuted }]}>
            Shift is a wellness and productivity tool, not a medical device or therapy.
          </Text>

          <TouchableOpacity
            style={[styles.ctaButton, { backgroundColor: theme.accent, shadowColor: theme.accent }]}
            onPress={() => navigation.replace('Breath')}
            accessibilityLabel="Start your first 120-second rescue"
          >
            <Text style={[styles.ctaButtonText, { color: theme.accentText }]}>Try your first 120s rescue ➔</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const currentQ = QUIZ_QUESTIONS[currentStep];
  const resolvedQuestion =
    typeof currentQ.question === 'function' ? currentQ.question(workContext) : currentQ.question;
  const resolvedOptions =
    typeof currentQ.options === 'function' ? currentQ.options(workContext) : currentQ.options;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]}>
      <StatusBar style={theme.statusBar} />
      <View style={styles.container}>
        {/* Progress Header */}
        <View style={styles.header}>
          <View style={styles.progressRow}>
            <View style={styles.headerLeftGroup}>
              {currentStep > 0 ? (
                <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
                  <Text style={[styles.backBtnText, { color: theme.textSecondary }]}>← Back</Text>
                </TouchableOpacity>
              ) : null}
              <Text style={[styles.stepIndicator, { color: theme.accent }]}>
                Step {currentStep + 1} of {QUIZ_QUESTIONS.length}
              </Text>
            </View>
            <Text style={[styles.progressNumber, { color: theme.textMuted }]}>{progressPercent}%</Text>
          </View>
          <View style={[styles.progressBarBackground, { backgroundColor: theme.surfaceSoft }]}>
            <View style={[styles.progressBarFill, { backgroundColor: theme.accent, width: `${progressPercent}%` }]} />
          </View>
        </View>

        {/* Question Content */}
        <ScrollView contentContainerStyle={styles.questionContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.categoryPill, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
            <Text style={[styles.categoryPillText, { color: theme.accent }]}>{currentQ.category}</Text>
          </View>
          <Text style={[styles.questionText, { color: theme.textPrimary }]}>{resolvedQuestion}</Text>
          <Text style={[styles.questionHint, { color: theme.textSecondary }]}>Tap the option that matches your daily reality:</Text>

          <View style={styles.optionsList}>
            {resolvedOptions.map((option, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.optionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
                activeOpacity={0.8}
                onPress={() => handleSelectOption(option)}
              >
                <View style={[styles.optionLetterBox, { backgroundColor: theme.surfaceSoft }]}>
                  <Text style={[styles.optionLetter, { color: theme.accent }]}>{String.fromCharCode(65 + idx)}</Text>
                </View>
                <View style={styles.optionTextCol}>
                  <Text style={[styles.optionText, { color: theme.textPrimary }]}>{option.text}</Text>
                  {option.subtitle ? (
                    <Text style={[styles.optionSubtitle, { color: theme.textMuted }]}>{option.subtitle}</Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            ))}

            {currentQ.allowOther && (
              <View>
                <TouchableOpacity
                  style={[
                    styles.optionCard,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    otherSelected && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setOtherSelected((prev) => !prev)}
                >
                  <View style={[styles.optionLetterBox, { backgroundColor: theme.surfaceSoft }]}>
                    <Text style={[styles.optionLetter, { color: theme.accent }]}>D</Text>
                  </View>
                  <View style={styles.optionTextCol}>
                    <Text style={[styles.optionText, { color: theme.textPrimary }]}>Other (write your own)</Text>
                    <Text style={[styles.optionSubtitle, { color: theme.textMuted }]}>Personalizes your AI micro-steps</Text>
                  </View>
                </TouchableOpacity>

                {otherSelected && (
                  <View style={[styles.otherInputBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <TextInput
                      style={[styles.otherInput, { backgroundColor: theme.bg, color: theme.textPrimary, borderColor: theme.border }]}
                      placeholder={currentQ.otherPlaceholder || 'Type your own answer...'}
                      placeholderTextColor={theme.textMuted}
                      value={otherText}
                      onChangeText={setOtherText}
                      autoFocus
                    />
                    <TouchableOpacity
                      style={[styles.otherContinueBtn, { backgroundColor: theme.accent }]}
                      onPress={handleSubmitOther}
                    >
                      <Text style={[styles.otherContinueText, { color: theme.accentText }]}>
                        {otherText.trim().length > 0 ? 'Continue ➔' : 'Skip / Continue ➔'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Footer Note */}
        <View style={styles.footerNote}>
          <Text style={[styles.footerNoteText, { color: theme.textMuted }]}>
            Shift is a wellness and productivity tool, not a medical device or therapy. Stored 100% locally.
          </Text>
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
    paddingHorizontal: 22,
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  header: {
    paddingTop: 8,
    marginBottom: 20,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepIndicator: {
    color: '#2DD4BF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  progressNumber: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: '#1E2536',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2DD4BF',
  },
  questionContent: {
    paddingVertical: 10,
  },
  questionText: {
    color: '#F9FAFB',
    fontSize: 23,
    fontWeight: '800',
    lineHeight: 32,
    marginBottom: 10,
  },
  questionHint: {
    color: '#94A3B8',
    fontSize: 13,
    marginBottom: 28,
  },
  optionsList: {
    gap: 14,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111522',
    borderWidth: 1.5,
    borderColor: '#212A3D',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  optionCardSelected: {
    borderColor: '#2DD4BF',
    backgroundColor: 'rgba(45, 212, 191, 0.08)',
  },
  otherInputBox: {
    marginTop: 10,
    backgroundColor: '#111522',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2A354A',
    gap: 10,
  },
  otherInput: {
    backgroundColor: '#0B0E17',
    color: '#F9FAFB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#1E2536',
  },
  otherContinueBtn: {
    backgroundColor: '#2DD4BF',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  otherContinueText: {
    color: '#08090C',
    fontSize: 13,
    fontWeight: '800',
  },
  optionLetterBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1B2335',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  optionLetter: {
    color: '#2DD4BF',
    fontSize: 13,
    fontWeight: '700',
  },
  optionTextCol: {
    flex: 1,
  },
  optionText: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  optionSubtitle: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  backBtnText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(45, 212, 191, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.3)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  categoryPillText: {
    color: '#2DD4BF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  contextBadge: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.35)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  contextBadgeText: {
    color: '#A5B4FC',
    fontSize: 11,
    fontWeight: '700',
  },
  footerNote: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  footerNoteText: {
    color: '#475569',
    fontSize: 11,
    textAlign: 'center',
  },
  resultContainer: {
    flex: 1,
    paddingHorizontal: 22,
    paddingVertical: 18,
    justifyContent: 'space-between',
  },
  resultBadge: {
    alignSelf: 'center',
    backgroundColor: 'rgba(45, 212, 191, 0.12)',
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.3)',
    marginTop: 8,
  },
  resultBadgeText: {
    color: '#2DD4BF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  gaugeCard: {
    backgroundColor: '#111522',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#242F44',
    marginVertical: 14,
  },
  gaugeTitle: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 16,
    textTransform: 'uppercase',
  },
  scoreCircle: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#171E2E',
    borderWidth: 3,
    borderColor: '#2DD4BF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  scoreNumber: {
    color: '#F9FAFB',
    fontSize: 40,
    fontWeight: '800',
  },
  scoreSub: {
    color: '#2DD4BF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  profileTag: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  insightBox: {
    backgroundColor: '#0F131E',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1D2536',
  },
  insightHeadline: {
    color: '#F9FAFB',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  insightBody: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  insightCallout: {
    color: '#2DD4BF',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  disclaimerText: {
    color: '#64748B',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    marginVertical: 6,
  },
  ctaButton: {
    backgroundColor: '#2DD4BF',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#2DD4BF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
    marginBottom: 10,
  },
  ctaButtonText: {
    color: '#08090C',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
});
