import React from 'react';
import { ToastItem } from '../types/game';
import { Sparkles, DollarSign, Compass, AlertTriangle } from 'lucide-react';

interface ToastFeedProps {
  toasts: ToastItem[];
}

export const ToastFeed: React.FC<ToastFeedProps> = ({ toasts }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed z-40 flex w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-2"
      style={{
        top: 'max(4.5rem, calc(env(safe-area-inset-top) + 3.75rem))',
        right: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      {toasts.map((t) => {
        const toneStyles = {
          amber: 'border-amber-400/50 bg-stone-900/90 text-amber-100',
          emerald: 'border-emerald-400/50 bg-stone-900/90 text-emerald-100',
          cyan: 'border-cyan-400/50 bg-stone-900/90 text-cyan-100',
          rose: 'border-rose-400/50 bg-stone-900/90 text-rose-100',
        }[t.tone];

        const Icon =
          t.tone === 'emerald'
            ? DollarSign
            : t.tone === 'cyan'
              ? Sparkles
              : t.tone === 'rose'
                ? AlertTriangle
                : Compass;

        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-xl backdrop-blur-md transition-all ${toneStyles}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 opacity-90" />
            <div className="min-w-0">
              <div className="text-sm font-semibold leading-tight">{t.title}</div>
              {t.subtitle && (
                <div className="mt-0.5 text-xs text-stone-300 leading-snug">{t.subtitle}</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
