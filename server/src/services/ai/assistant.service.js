// Ask FinAura: deterministic grounding → LLM explanation → numeric verification → fallback.
import { groundQuestion, ASSISTANT_SYSTEM_PROMPT } from '../../../../shared/engine/assistant.js';
import { generate, aiStatus } from './provider.js';

function collectNumbers(value, out = []) {
  if (typeof value === 'number' && Number.isFinite(value)) out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectNumbers(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectNumbers(v, out));
  else if (typeof value === 'string') {
    for (const m of value.matchAll(/₹\s?([\d,]+(?:\.\d+)?)/g)) out.push(Number(m[1].replace(/,/g, '')));
  }
  return out;
}

/**
 * Guards against hallucinated figures: every rupee amount in the model's answer must match
 * (within ₹1, or a K/L rounding) a number we computed. Returns the list of unknown amounts.
 */
export function unverifiedAmounts(answer, grounded) {
  const known = collectNumbers([grounded.context, grounded.facts, grounded.fallback]).map((n) => Math.abs(n));
  const found = [...answer.matchAll(/₹\s?([\d,]+(?:\.\d+)?)\s*(k|l|lakh|cr)?/gi)].map((m) => {
    const n = Number(m[1].replace(/,/g, ''));
    const unit = (m[2] || '').toLowerCase();
    return { raw: m[0].trim(), value: unit === 'k' ? n * 1e3 : unit === 'l' || unit === 'lakh' ? n * 1e5 : unit === 'cr' ? n * 1e7 : n, rounded: !!unit };
  });
  return found.filter(({ value, rounded }) => !known.some((k) => Math.abs(k - value) <= (rounded ? Math.max(1, k * 0.051) : 1))).map((f) => f.raw);
}

export async function answerQuestion(state, today, { question, history = [] }) {
  const grounded = groundQuestion(state, today, question);
  const base = { intent: grounded.intent, title: grounded.title, facts: grounded.facts, question };
  const status = aiStatus();
  if (!status.enabled) {
    return { ...base, answer: grounded.fallback, source: 'engine', notice: 'AI explanations are off; this answer comes straight from the FinAura engine.' };
  }

  const prompt = `User question: """${question}"""

Facts computed by the FinAura engine (JSON, the ONLY source of numbers you may use):
${JSON.stringify({ title: grounded.title, today: grounded.today, currentBalance: grounded.currentBalance, ...grounded.context }, null, 1)}

Reference explanation written by the engine (accurate, you may rephrase it):
${grounded.fallback}

Write the answer for the user now.`;

  try {
    const text = await generate({
      system: ASSISTANT_SYSTEM_PROMPT,
      messages: [...history.slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 1200) })), { role: 'user', content: prompt }],
    });
    const unknown = unverifiedAmounts(text, grounded);
    if (unknown.length) {
      return { ...base, answer: grounded.fallback, source: 'engine', notice: 'The AI response contained figures that could not be verified, so the engine’s answer is shown instead.' };
    }
    return { ...base, answer: text, source: 'ai', provider: status.provider };
  } catch (err) {
    const notice =
      err.code === 'AI_RATE_LIMITED'
        ? 'The AI service is busy right now; here is the engine’s answer.'
        : 'The AI service is unavailable right now; here is the engine’s answer.';
    if (!process.env.NODE_ENV?.startsWith('test')) console.warn('[ai] falling back:', err.message);
    return { ...base, answer: grounded.fallback, source: 'engine', notice };
  }
}
