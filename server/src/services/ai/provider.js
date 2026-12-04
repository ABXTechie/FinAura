// Thin, dependency-free LLM clients. Keys stay on the server; the model only ever sees
// pre-computed facts (never database access).
import { env } from '../../config/env.js';

export class AIProviderError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.status = status;
    this.code = code || 'AI_PROVIDER_ERROR';
  }
}

export function aiStatus() {
  if (env.AI_PROVIDER === 'gemini' && env.GEMINI_API_KEY) return { enabled: true, provider: 'gemini', model: env.GEMINI_MODEL };
  if (env.AI_PROVIDER === 'groq' && env.GROQ_API_KEY) return { enabled: true, provider: 'groq', model: env.GROQ_MODEL };
  return { enabled: false, provider: 'none', model: null };
}

async function fetchJSON(url, init) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), env.AI_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AIProviderError(body?.error?.message || `AI provider returned ${res.status}`, { status: res.status, code: res.status === 429 ? 'AI_RATE_LIMITED' : 'AI_PROVIDER_ERROR' });
    }
    return body;
  } catch (err) {
    if (err.name === 'AbortError') throw new AIProviderError('AI provider timed out', { code: 'AI_TIMEOUT' });
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {{system: string, messages: {role: 'user'|'assistant', content: string}[]}} input
 * @returns {Promise<string>}
 */
export async function generate({ system, messages }) {
  const status = aiStatus();
  if (!status.enabled) throw new AIProviderError('No AI provider configured', { code: 'AI_DISABLED' });

  if (status.provider === 'gemini') {
    const body = await fetchJSON(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
    });
    const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
    if (!text) throw new AIProviderError('Empty response from Gemini');
    return text;
  }

  const body = await fetchJSON('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GROQ_API_KEY}` },
    body: JSON.stringify({ model: env.GROQ_MODEL, temperature: 0.2, max_tokens: 2048, ...(env.GROQ_MODEL.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : {}), messages: [{ role: 'system', content: system }, ...messages] }),
  });
  const text = body?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new AIProviderError('Empty response from Groq');
  return text;
}
