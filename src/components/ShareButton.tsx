import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2, Sparkles } from 'lucide-react';
import { HOOPONOPONO_CREDIT, HOOPONOPONO_MESSAGE } from '../lib/hooponopono';

interface ShareButtonProps {
  todayCompleted: number;
  todayTotal: number;
  streak: number;
  steps: number;
  waterCups: number;
  waterGoalCups: number;
  standBreaks: number;
}

export function ShareButton({
  todayCompleted,
  todayTotal,
  streak,
  steps,
  waterCups,
  waterGoalCups,
  standBreaks,
}: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const shareText = async (payload: { title: string; text: string; url?: string }) => {
    const combined = payload.url ? `${payload.text}\n${payload.url}` : payload.text;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(payload);
        showFeedback('Shared!');
        setOpen(false);
        return;
      } catch (err: unknown) {
        // Ignore user cancel; otherwise fall back to clipboard
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(combined);
      showFeedback('Copied to clipboard');
      setOpen(false);
    } catch {
      showFeedback('Copy unavailable here');
    }
  };

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleShareApp = () =>
    shareText({
      title: 'Roubuddy — Daily Routine & Mindful Wellness',
      text: `Join me on Roubuddy for calm routines, yoga, sports tracking, hydration alerts, and mindful wellness.\n\n"${HOOPONOPONO_MESSAGE}" ${HOOPONOPONO_CREDIT}`,
      url: appUrl,
    });

  const handleShareProgress = () =>
    shareText({
      title: 'My Roubuddy daily check-in',
      text: [
        `Today on Roubuddy:`,
        `• Routines: ${todayCompleted}/${todayTotal} done`,
        `• Streak: ${streak} day${streak === 1 ? '' : 's'}`,
        `• Steps: ${steps.toLocaleString()}`,
        `• Hydration: ${waterCups}/${waterGoalCups} cups`,
        `• Stand breaks: ${standBreaks}`,
        ``,
        `${HOOPONOPONO_MESSAGE} ${HOOPONOPONO_CREDIT}`,
      ].join('\n'),
      url: appUrl,
    });

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Share Roubuddy"
        title="Share app or daily progress"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer whitespace-nowrap"
      >
        {feedback ? (
          <Check className="w-3.5 h-3.5 text-[#059669]" />
        ) : (
          <Share2 className="w-3.5 h-3.5" />
        )}
        <span className="hidden sm:inline">{feedback || 'Share'}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-lg p-1.5 z-50"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleShareApp}
            className="w-full flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-left hover:bg-[var(--surface-muted)] transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[var(--ink)]">Share Roubuddy app</div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                Send link & Hoʻoponopono note
              </div>
            </div>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleShareProgress}
            className="w-full flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-left hover:bg-[var(--surface-muted)] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#0f766e] mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[var(--ink)]">Share today’s progress</div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                Tasks, streak, steps & hydration
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
