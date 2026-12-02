// src/core/offlineHeuristics.ts
// Pure offline task-deconstruction rules (zero network/RN dependencies).

import { WorkContext } from './types';

export interface OfflineRule {
  pattern: RegExp;
  initial: string;
  smaller: string;
  next: string;
}

export const OFFLINE_SMART_DECONSTRUCTORS: OfflineRule[] = [
  {
    pattern: /\b(email|inbox|reply|message|slack)\b/i,
    initial: 'Open your inbox and type just the recipient’s name.',
    smaller: 'Just tap the email app icon and look at the screen.',
    next: 'Type one rough sentence without worrying about tone.',
  },
  {
    pattern: /\b(tax|bills?|invoice|finance|receipt)\b/i,
    initial: 'Place one paper bill or tab flat in front of you.',
    smaller: 'Just touch the envelope or click the bookmark.',
    next: 'Read only the total amount due and write it down.',
  },
  {
    pattern: /\b(thesis|essay|paper|study|assignment|report|article|write|doc)\b/i,
    initial: 'Open a blank document and title it Draft.',
    smaller: 'Just open your laptop lid and wake the screen.',
    next: 'Write three messy bullet points for the first section.',
  },
  {
    pattern: /\b(clean|room|laundry|dishes|trash|declutter|tidy)\b/i,
    initial: 'Pick up exactly two items off the floor.',
    smaller: 'Stand up and touch one object that is out of place.',
    next: 'Put just three items into their proper spot or basket.',
  },
  {
    pattern: /\b(call|phone|talk|doctor|dentist|appointment)\b/i,
    initial: 'Open your phone dialer and type three digits.',
    smaller: 'Pick up your phone and unlock the home screen.',
    next: 'Write down your first sentence, then press the call button.',
  },
  {
    pattern: /\b(gym|workout|exercise|walk|run)\b/i,
    initial: 'Put on your left sneaker and tie it.',
    smaller: 'Stand up and take two steps toward your shoes.',
    next: 'Step outside your front door for 60 seconds.',
  },
  {
    pattern: /\b(code|bug|program|develop|github)\b/i,
    initial: 'Open your editor and look at the first line.',
    smaller: 'Just wake your computer and open the project folder.',
    next: 'Add one comment describing the smallest fix needed.',
  },
];

const NEXT_FALLBACK_POOL = [
  'Stay with this for 60 seconds without editing or judging.',
  'Complete just the very next visible line or item.',
  'Keep going for one more tiny piece, then pause if you want.',
  'Wrap up the small part in front of you right now.',
];

export function getOfflineAtomicStep(
  cleanPrompt: string,
  mode: 'initial' | 'smaller' | 'next' = 'initial',
  workContext?: WorkContext | null,
  previousStep?: string | null
): string {
  for (const item of OFFLINE_SMART_DECONSTRUCTORS) {
    if (item.pattern.test(cleanPrompt)) {
      const candidate =
        workContext === 'mobile' && mode === 'smaller' && /laptop|computer/i.test(item[mode])
          ? 'Open your Notes app and type a two-word title.'
          : item[mode];
      if (candidate !== previousStep) {
        return candidate;
      }
      break;
    }
  }

  if (mode === 'smaller') {
    return 'Sit upright, place one hand on your desk, and exhale.';
  }
  if (mode === 'next') {
    const idx = previousStep ? NEXT_FALLBACK_POOL.indexOf(previousStep) : -1;
    return NEXT_FALLBACK_POOL[(idx + 1) % NEXT_FALLBACK_POOL.length];
  }
  const shortTask = cleanPrompt.split(/\s+/).slice(0, 4).join(' ');
  return `Open what you need for "${shortTask}" and touch step one.`;
}

export function getOfflineChecklist(
  cleanPrompt: string,
  workContext?: WorkContext | null
): string[] {
  for (const item of OFFLINE_SMART_DECONSTRUCTORS) {
    if (item.pattern.test(cleanPrompt)) {
      const step1 =
        workContext === 'mobile' && /laptop|computer/i.test(item.smaller)
          ? 'Open your Notes app and type a two-word title.'
          : item.smaller;
      return [step1, item.initial, item.next];
    }
  }

  const shortTask = cleanPrompt.split(/\s+/).slice(0, 4).join(' ');
  return [
    `Sit upright and open what you need for "${shortTask}".`,
    'Do only the first 60 seconds without editing.',
    'Complete one tiny piece and mark it done.',
  ];
}
