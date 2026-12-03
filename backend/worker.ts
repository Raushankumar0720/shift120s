// backend/worker.ts
// Cloudflare Worker Proxy for Shift: Holds GEMINI_API_KEY securely in serverless environment.

export interface Env {
  GEMINI_API_KEY: string;
}

const SINGLE_STEP_PROMPT = `You are Shift's task deconstructor.
The user is feeling overwhelmed and stuck starting a task.
Your job is to shrink their dreaded task into EXACTLY ONE non-threatening, physically concrete micro-step.

STRICT CONSTRAINTS:
1. Must be under 12 words.
2. Must start with an immediate physical action verb (e.g., "Open", "Stand", "Place", "Write", "Put", "Pick up", "Sit").
3. Do NOT include planning or multi-steps (no "first... then...").
4. Make the physical barrier to start almost zero.
5. Never mention clinical or medical terms.
6. Output ONLY the micro-step sentence. Do NOT use quotes or conversational filler.`;

const FROZEN_STEP_ADDENDUM = `
CRITICAL: The user is in a deep freeze / exhausted state (possibly lying in bed or staring blankly).
Make the step an ultra-tiny 5-second physical micro-movement that breaks physical inertia first (e.g. sitting up, placing feet on floor, opening just the app or notebook).`;

const MILD_STEP_ADDENDUM = `
NOTE: The user has mild hesitation (not deeply frozen). Give a crisp, concrete 2-minute starting action that builds immediate momentum.`;

const CHECKLIST_SYSTEM_PROMPT = `You are Shift's task deconstructor.
Break the user's avoided task into EXACTLY 3 sequential, tiny, physically concrete micro-steps.
Each step must be under 10 words and start with an immediate physical action verb.
Never mention clinical or medical terms.
Output ONLY 3 lines numbered 1., 2., 3. with no extra text.`;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: CORS_HEADERS });
    }

    try {
      const body = (await request.json()) as {
        prompt?: string;
        mode?: string;
        freezeLevel?: 'mild' | 'stuck' | 'frozen';
        audioBase64?: string;
        mimeType?: string;
      };
      const prompt = body?.prompt;
      const mode = body?.mode;
      const freezeLevel = body?.freezeLevel === 'frozen' || body?.freezeLevel === 'mild' ? body.freezeLevel : 'stuck';

      const apiKey = env.GEMINI_API_KEY;
      if (!apiKey) {
        return jsonResponse({ error: 'Worker API key is not configured' }, 500);
      }

      // Voice-to-Task transcription mode
      if (mode === 'transcribe') {
        const audioBase64 = body?.audioBase64;
        const mimeType = body?.mimeType || 'audio/mp4';
        if (!audioBase64 || typeof audioBase64 !== 'string') {
          return jsonResponse({ error: 'Missing audioBase64' }, 400);
        }
        const transcribePayload = {
          contents: [
            {
              parts: [
                {
                  text: 'Transcribe what the user says they are avoiding or stuck on into one clean, short sentence (under 15 words). Output ONLY the transcribed task text with no quotes or extra commentary.',
                },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: audioBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 80,
            thinkingConfig: { thinkingBudget: 0 },
          },
        };
        const tRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(transcribePayload),
          }
        );
        if (!tRes.ok) {
          return jsonResponse({ error: `Transcription failed (${tRes.status})` }, 502);
        }
        const tData: any = await tRes.json();
        const transcript = (tData?.candidates?.[0]?.content?.parts?.[0]?.text || '')
          .replace(/^["']|["']$/g, '')
          .trim();
        return jsonResponse({ transcript });
      }

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return jsonResponse({ error: 'Missing prompt' }, 400);
      }

      const isChecklist = mode === 'checklist';
      const basePrompt = isChecklist ? CHECKLIST_SYSTEM_PROMPT : SINGLE_STEP_PROMPT;
      const systemPrompt =
        freezeLevel === 'frozen'
          ? `${basePrompt}\n${FROZEN_STEP_ADDENDUM}`
          : freezeLevel === 'mild'
          ? `${basePrompt}\n${MILD_STEP_ADDENDUM}`
          : basePrompt;

      const MODELS = [
        'gemini-2.5-flash-lite',
        'gemini-2.5-flash',
        'gemini-3-flash-preview',
        'gemini-flash-latest',
      ];
      const payload = {
        system_instruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            parts: [{ text: `${prompt.trim().slice(0, 450)}` }],
          },
        ],
        generationConfig: {
          temperature: isChecklist ? 0.25 : 0.3,
          maxOutputTokens: isChecklist ? 220 : 120,
          thinkingConfig: { thinkingBudget: 0 },
        },
      };

      let geminiRes: Response | null = null;
      let lastStatus = 502;
      for (const model of MODELS) {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        lastStatus = res.status;
        if (res.ok) {
          geminiRes = res;
          break;
        }
      }

      // If static aliases all returned 404, query available models dynamically
      if (!geminiRes && lastStatus === 404) {
        const listRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
        );
        if (listRes.ok) {
          const listData: any = await listRes.json();
          const candidate = (listData?.models || []).find(
            (m: any) =>
              Array.isArray(m.supportedGenerationMethods) &&
              m.supportedGenerationMethods.includes('generateContent') &&
              /flash/i.test(m.name || '')
          );
          if (candidate?.name) {
            const dynUrl = `https://generativelanguage.googleapis.com/v1beta/${candidate.name}:generateContent?key=${apiKey}`;
            const dynRes = await fetch(dynUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            lastStatus = dynRes.status;
            if (dynRes.ok) {
              geminiRes = dynRes;
            }
          }
        }
      }

      if (!geminiRes) {
        return jsonResponse({ error: `Upstream AI request failed (${lastStatus})` }, 502);
      }

      const data: any = await geminiRes.json();
      const rawText = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();

      if (isChecklist) {
        const steps = rawText
          .split(/\r?\n/)
          .map((l: string) => l.replace(/^\s*\d+[\.\)]\s*/, '').replace(/^[-*]\s*/, '').trim())
          .filter((l: string) => l.length > 0)
          .slice(0, 3);
        return jsonResponse({ step: rawText, steps });
      }

      const step = rawText.replace(/^["']|["']$/g, '').trim();
      return jsonResponse({ step });
    } catch {
      return jsonResponse({ error: 'Deconstruction failed' }, 500);
    }
  },
};
