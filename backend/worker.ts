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
2. Must start with an immediate physical action verb (e.g., "Open", "Stand", "Place", "Write", "Put", "Pick up").
3. Do NOT include planning or multi-steps (no "first... then...").
4. Make the physical barrier to start almost zero.
5. Never mention clinical or medical terms.
6. Output ONLY the micro-step sentence. Do NOT use quotes or conversational filler.`;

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
      const body = (await request.json()) as { prompt?: string; mode?: string };
      const prompt = body?.prompt;
      const mode = body?.mode;
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return jsonResponse({ error: 'Missing prompt' }, 400);
      }

      const apiKey = env.GEMINI_API_KEY;
      if (!apiKey) {
        return jsonResponse({ error: 'Worker API key is not configured' }, 500);
      }

      const isChecklist = mode === 'checklist';
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
      const payload = {
        system_instruction: {
          parts: [{ text: isChecklist ? CHECKLIST_SYSTEM_PROMPT : SINGLE_STEP_PROMPT }],
        },
        contents: [
          {
            parts: [{ text: `Task I am avoiding: "${prompt.trim().slice(0, 400)}"` }],
          },
        ],
        generationConfig: {
          temperature: isChecklist ? 0.25 : 0.3,
          maxOutputTokens: isChecklist ? 140 : 50,
        },
      };

      const geminiRes = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!geminiRes.ok) {
        return jsonResponse({ error: 'Upstream AI request failed' }, 502);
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
