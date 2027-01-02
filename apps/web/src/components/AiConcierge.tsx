'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, MessageCircle, Send, ShoppingCart, Sparkles, X } from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import { apiFetch } from '../lib/api';
import { useAuth, useBasket, useLocation } from './Providers';

interface ConciergeAction {
  type: string;
  material?: {
    id: string;
    slug: string;
    name: string;
    categoryGroup: string;
    grade?: string;
    unit: 'KG' | 'PIECE';
    ratePerUnitInr: number;
    disposalFeePerUnitInr: number;
    co2FactorKg: number;
    minQty?: number;
    customName?: string;
  };
  qty?: number;
  materialId?: string;
  condition?: string;
  note?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  applied?: string[];
}

const QUICK_PROMPTS = [
  'Add 5 kg newspaper',
  'Add 2 old laptops',
  'Make newspaper 10 kg',
  'Remove newspaper from basket',
];

export function AiConcierge() {
  const { user } = useAuth();
  const { items, count, addItem, updateItem, removeItem, clear } = useBasket();
  const { cityCode } = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setInput('');
    const history = messages.slice(-6).map((m) => ({ role: m.role, content: m.text }));
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setBusy(true);
    try {
      const res = await apiFetch<{ reply: string; actions?: ConciergeAction[] }>(
        '/api/v1/support/assistant',
        {
          method: 'POST',
          body: JSON.stringify({
            message: trimmed,
            cityCode,
            history,
            basket: items.map((i) => ({
              materialId: i.materialId,
              name: i.name,
              slug: i.slug,
              qty: i.qty,
              unit: i.unit,
              condition: i.condition,
              note: i.note,
            })),
          }),
        },
      );
      const applied = applyActions(res.actions ?? []);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, applied }]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: e instanceof Error ? e.message : 'Could not reach the concierge.' },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function applyActions(actions: ConciergeAction[]): string[] {
    const notes: string[] = [];
    const nameById = new Map(items.map((i) => [i.materialId, i.name]));
    for (const a of actions) {
      if (a.type === 'clear') {
        clear();
        notes.push('Cleared your pickup basket');
        continue;
      }
      if (a.type === 'add' && a.material) {
        const qty = Number(a.qty ?? a.material.minQty ?? 1);
        addItem(a.material, qty);
        if (a.condition || a.note) {
          updateItem(a.material.id, {
            ...(a.condition ? { condition: a.condition } : {}),
            ...(a.note ? { note: a.note } : {}),
          });
        }
        notes.push(
          `Added ${qty} ${a.material.unit.toLowerCase()} of ${a.material.name}${a.condition ? ` (${a.condition})` : ''}`,
        );
        continue;
      }
      if (a.type === 'update' && a.materialId) {
        const name = nameById.get(a.materialId) || 'item';
        if (a.qty !== undefined && a.qty <= 0) {
          removeItem(a.materialId);
          notes.push(`Removed ${name}`);
        } else {
          updateItem(a.materialId, {
            ...(a.qty !== undefined ? { qty: a.qty } : {}),
            ...(a.condition ? { condition: a.condition } : {}),
            ...(a.note !== undefined ? { note: a.note } : {}),
          });
          const bits: string[] = [];
          if (a.qty !== undefined) bits.push(`quantity ${a.qty}`);
          if (a.condition) bits.push(`condition ${a.condition}`);
          if (a.note !== undefined) bits.push(`note "${a.note}"`);
          notes.push(`Updated ${name}: ${bits.join(', ')}`);
        }
        continue;
      }
      if (a.type === 'remove' && a.materialId) {
        removeItem(a.materialId);
        notes.push(`Removed ${nameById.get(a.materialId) || 'item'}`);
      }
    }
    return notes;
  }

  const basketValue = items.reduce(
    (sum, i) =>
      sum +
      (i.ratePerUnitInr > 0
        ? i.ratePerUnitInr * i.qty
        : -i.disposalFeePerUnitInr * i.qty),
    0,
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open WRAPSCRAP AI Concierge"
        className="fixed bottom-24 right-4 z-[95] flex items-center gap-2 rounded-full bg-emeraldBrand px-4 py-3 text-xs font-extrabold text-white shadow-lift transition hover:bg-forest md:bottom-6 md:right-6"
      >
        {open ? <X className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
        <span className="hidden sm:inline">{open ? 'Close' : 'AI Concierge'}</span>
        {!open && count > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-limeBrand px-1 text-[10px] font-extrabold text-forest">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-40 right-4 z-[96] flex h-[30rem] max-h-[72vh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-emerald-950/[0.08] bg-white shadow-lift md:bottom-24 md:right-6">
          <div className="flex items-center justify-between gap-2 border-b border-emerald-950/[0.06] bg-emeraldBrand px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold">AI Concierge · Gemini</div>
                <div className="text-[10px] font-semibold text-emerald-50/80">
                  Add and customize basket items by chat
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close concierge"
              className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-softBg/60 px-3 py-3">
            {messages.length === 0 && (
              <div className="rounded-2xl bg-white p-4 text-xs leading-relaxed text-charcoal/70 shadow-soft">
                <div className="flex items-center gap-1.5 font-extrabold text-ink">
                  <Sparkles className="h-3.5 w-3.5 text-emeraldBrand" /> Hello{user?.name ? `, ${user.name}` : ''}!
                </div>
                <p className="mt-1.5">
                  Tell me what you want to recycle. I can add items to your pickup basket, change
                  quantity, add condition notes, or remove items.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void send(p)}
                      className="rounded-full border border-emeraldBrand/20 bg-emeraldBrand/5 px-2.5 py-1 text-[10px] font-bold text-emeraldBrand hover:bg-emeraldBrand/10"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-emeraldBrand text-white'
                      : 'border border-emerald-950/[0.06] bg-white text-ink shadow-soft'
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                  {m.applied && m.applied.length > 0 && (
                    <div className="mt-2 space-y-0.5 border-t border-emerald-950/[0.06] pt-2 text-[11px] font-bold text-emeraldBrand">
                      {m.applied.map((a, i) => (
                        <div key={i}>✓ {a}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-emerald-950/[0.06] bg-white px-3 py-2 text-xs text-charcoal/50 shadow-soft">
                  Thinking…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {user ? (
            <>
              <div className="border-t border-emerald-950/[0.06] bg-white px-3 py-2">
                <Link
                  href="/basket"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-xl bg-softBg px-3 py-2 text-[11px] font-bold text-ink hover:bg-emeraldBrand/10"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ShoppingCart className="h-3.5 w-3.5 text-emeraldBrand" />
                    {count} item{count === 1 ? '' : 's'} in basket
                  </span>
                  <span className="text-emeraldBrand">
                    {count > 0 ? `Est. ${formatINR(Math.max(0, basketValue))}` : 'Open basket'} →
                  </span>
                </Link>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(input);
                }}
                className="flex gap-2 border-t border-emerald-950/[0.06] bg-white px-3 py-3"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="e.g. Add 5 kg newspaper, condition good"
                  className="input !py-2.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="btn-primary shrink-0 !px-3.5 !py-2.5 !text-xs"
                  aria-label="Send message"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </>
          ) : (
            <div className="border-t border-emerald-950/[0.06] bg-white px-3 py-3 text-center text-xs text-charcoal/65">
              <Link href="/login" className="font-bold text-emeraldBrand hover:underline">
                Sign in
              </Link>{' '}
              to chat with the concierge and add items to your basket.
            </div>
          )}
        </div>
      )}
    </>
  );
}
