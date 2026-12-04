import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Bot, Cpu, Eraser, ShieldCheck, Sparkles } from 'lucide-react';
import { SUGGESTED_QUESTIONS } from '@shared/engine/assistant.js';
import { useFinance } from '@/context/FinanceContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge, Tooltip } from '@/components/ui/misc';
import { PageHeader } from '@/components/common';

/** Minimal, safe markdown: **bold**, bullet lines and paragraphs (no HTML injection). */
function RichText({ text }) {
  const blocks = String(text).split(/\n{2,}/);
  const inline = (s, k) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={`${k}-${i}`} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <span key={`${k}-${i}`}>{part}</span>
      ),
    );
  return (
    <div className="space-y-2.5">
      {blocks.map((b, bi) => {
        const lines = b.split('\n').filter(Boolean);
        if (lines.length && lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
          return (
            <ul key={bi} className="space-y-1 pl-1">
              {lines.map((l, li) => (
                <li key={li} className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-primary" />
                  <span>{inline(l.replace(/^\s*[-*•]\s+/, ''), `${bi}-${li}`)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return <p key={bi}>{lines.map((l, li) => <span key={li}>{inline(l, `${bi}-${li}`)}{li < lines.length - 1 && <br />}</span>)}</p>;
      })}
    </div>
  );
}

function AssistantMessage({ m }) {
  const toneClass = { positive: 'text-positive', negative: 'text-negative' };
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary-soft">
        <Sparkles className="size-4 text-primary" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium">{m.title}</span>
          {m.source === 'ai' ? (
            <Tooltip content="Explanation written by the AI model from figures computed by FinAura’s engine. Every rupee amount was checked against those figures.">
              <span><Badge tone="primary"><ShieldCheck className="size-3" /> AI · verified figures</Badge></span>
            </Tooltip>
          ) : (
            <Tooltip content="Answer generated directly by FinAura’s deterministic engine.">
              <span><Badge tone="info"><Cpu className="size-3" /> Engine answer</Badge></span>
            </Tooltip>
          )}
        </div>
        {m.facts?.length > 0 && (
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {m.facts.slice(0, 4).map((f) => (
              <div key={f.label} className="rounded-lg border border-border bg-background-2/70 px-3 py-2">
                <div className="truncate text-[11px] text-muted-foreground">{f.label}</div>
                <div className={cn('tnum mt-0.5 truncate text-[13px] font-semibold', toneClass[f.tone])} title={f.value}>
                  {f.value}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="text-[14px] leading-relaxed text-muted-foreground">
          <RichText text={m.content} />
        </div>
        {m.notice && <p className="mt-2 text-[11.5px] text-subtle-foreground">{m.notice}</p>}
      </div>
    </div>
  );
}

function Typing() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-8 place-items-center rounded-lg border border-primary/25 bg-primary-soft">
        <Sparkles className="size-4 text-primary" />
      </span>
      <div className="flex items-center gap-1 rounded-full border border-border bg-card-2 px-3 py-2.5" aria-label="FinAura is thinking">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 animate-pulse-dot rounded-full bg-primary" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
        <span className="ml-2 text-xs text-muted-foreground">Crunching your numbers…</span>
      </div>
    </div>
  );
}

export default function Assistant() {
  const fin = useFinance();
  const storeKey = `finaura-chat-${fin.mode}`;
  const [messages, setMessages] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storeKey) || '[]');
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    sessionStorage.setItem(storeKey, JSON.stringify(messages.slice(-40)));
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, storeKey]);

  const ask = async (q) => {
    const question = q.trim();
    if (!question || busy) return;
    setInput('');
    const history = messages.slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
    setMessages((m) => [...m, { id: Date.now(), role: 'user', content: question }]);
    setBusy(true);
    try {
      const r = await fin.ask(question, history);
      setMessages((m) => [...m, { id: Date.now() + 1, role: 'assistant', content: r.answer, title: r.title, facts: r.facts, source: r.source, notice: r.notice }]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { id: Date.now() + 1, role: 'assistant', title: 'Couldn’t answer that', content: e.code === 'RATE_LIMITED' ? 'You’re asking a little too fast. Wait a few seconds and try again.' : e.message || 'Something went wrong.', source: 'engine', facts: [] },
      ]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const empty = messages.length === 0;

  return (
    <div className="flex min-h-[calc(100dvh-9rem)] flex-col">
      <PageHeader guide="ask"
        title="Ask FinAura"
        description="Ask about your money in plain language. FinAura computes the answer from your data first; the AI only explains it."
        actions={
          !empty && (
            <Button variant="ghost" size="sm" onClick={() => setMessages([])}>
              <Eraser /> Clear chat
            </Button>
          )
        }
      />

      <div className="surface flex flex-1 flex-col overflow-hidden rounded-xl">
        <div className="flex-1 space-y-6 overflow-y-auto p-4 scrollbar-thin sm:p-6">
          {empty ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center py-6 text-center">
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="grid size-14 place-items-center rounded-2xl border border-primary/25 bg-primary-soft shadow-[0_0_40px_-8px_var(--ring)]">
                <Bot className="size-6 text-primary" />
              </motion.div>
              <h2 className="mt-4 text-lg font-semibold tracking-tight">What would you like to know?</h2>
              <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
                {fin.mode === 'demo' ? 'Answers use Alex’s demo data, including any changes you made in this tab.' : 'Answers use only your own records. Your data is never used to train models.'}
              </p>
              <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.slice(0, 8).map((q, i) => (
                  <motion.button
                    key={q}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.04 * i }}
                    onClick={() => ask(q)}
                    className="cursor-pointer rounded-lg border border-border bg-background-2/60 px-3.5 py-2.5 text-left text-[13px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    {q}
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
                  {m.role === 'user' ? (
                    <div className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[14px] text-primary-foreground">{m.content}</div>
                    </div>
                  ) : (
                    <AssistantMessage m={m} />
                  )}
                </motion.div>
              ))}
              {busy && (
                <motion.div key="typing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Typing />
                </motion.div>
              )}
            </AnimatePresence>
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-border bg-background-2/40 p-3 sm:p-4">
          {!empty && (
            <div className="mb-2.5 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
              {SUGGESTED_QUESTIONS.filter((q) => !messages.some((m) => m.content === q))
                .slice(0, 5)
                .map((q) => (
                  <button key={q} onClick={() => ask(q)} disabled={busy} className="shrink-0 cursor-pointer rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground disabled:opacity-50">
                    {q}
                  </button>
                ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="flex items-end gap-2 rounded-xl border border-border-strong bg-background-2 p-1.5 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-ring/25"
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, 500))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  ask(input);
                }
              }}
              rows={1}
              placeholder="e.g. How much will I have left after this month’s bills?"
              aria-label="Ask a question about your finances"
              className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-2.5 py-2 text-sm placeholder:text-subtle-foreground focus:outline-none"
            />
            <Button type="submit" size="icon" disabled={!input.trim() || busy} aria-label="Send question">
              <ArrowUp />
            </Button>
          </form>
          <p className="mt-2 text-center text-[11px] text-subtle-foreground">Figures come from FinAura’s engine. Explanations are informational, not financial advice.</p>
        </div>
      </div>
    </div>
  );
}
