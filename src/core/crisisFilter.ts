// src/core/crisisFilter.ts
// Pure conservative local crisis keyword filter (no AI, no network).

const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill\s*my\s*self|kms|end\s*my\s*life|take\s*my\s*own\s*life)\b/i,
  /\b(suicide|suicidal|want\s*to\s*die|better\s*off\s*dead)\b/i,
  /\b(self[\s-]*harm|cut\s*my\s*self|hurt\s*my\s*self)\b/i,
  /\b(overdose|jump\s*off|hang\s*my\s*self|no\s*reason\s*to\s*live)\b/i,
];

export function checkCrisisIntent(input: string): { isCrisis: boolean } {
  const clean = (input || '').trim();
  if (!clean) return { isCrisis: false };
  return {
    isCrisis: CRISIS_PATTERNS.some((rx) => rx.test(clean)),
  };
}
