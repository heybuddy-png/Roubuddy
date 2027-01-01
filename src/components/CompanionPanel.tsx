import { useEffect, useRef, useState } from 'react';
import { Send, Loader2, X, Sun, Leaf, Heart, WifiOff } from 'lucide-react';
import type { ChatMessage, PersonaId } from '../types';
import type { LanguageOption } from '../types';
import type { UiStrings } from '../data/languages';
import {
  HOOPONOPONO_CREDIT,
  HOOPONOPONO_MESSAGE,
  HOOPONOPONO_NOTE,
} from '../lib/hooponopono';

interface CompanionPanelProps {
  activePersona: PersonaId;
  messages: ChatMessage[];
  loading: boolean;
  language: LanguageOption;
  ui: UiStrings;
  isOnline?: boolean;
  hooponoponoPulse?: number;
  onSwitchPersona: (persona: PersonaId) => void;
  onSendMessage: (text: string) => void;
  onCloseMobile?: () => void;
}

const ENHANCEMENT_LABELS: Record<string, string> = {
  tip: 'Tip',
  motivation: 'Motivation',
  progress: 'Progress',
  breathing: 'Breathing guidance',
  compliment: 'Compliment',
};

export function CompanionPanel({
  activePersona,
  messages,
  loading,
  language,
  ui,
  isOnline = true,
  hooponoponoPulse = 0,
  onSwitchPersona,
  onSendMessage,
  onCloseMobile,
}: CompanionPanelProps) {
  const [draft, setDraft] = useState('');
  const [avatarErr, setAvatarErr] = useState<Record<string, boolean>>({});
  const [showHooponopono, setShowHooponopono] = useState(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (hooponoponoPulse > 0) {
      setShowHooponopono(true);
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
      }
    }
  }, [hooponoponoPulse]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || loading) return;
    onSendMessage(cleaned);
    setDraft('');
  };

  const quickPrompts =
    activePersona === 'haritha'
      ? [
          'Guide me in a slow 1-minute breath.',
          'I feel a bit tense, help me ground.',
          'Switch back to routine.',
        ]
      : activePersona === 'yobuddy'
      ? [
          'Suggest a 5-minute morning stretch.',
          'How do I align my shoulders in Child’s Pose?',
          'Switch back to routine.',
        ]
      : [
          'Add task: evening reading, second, 8:00 PM',
          'Log 2 cups of water',
          'Switch to yoga with Yobuddy.',
        ];

  const isHaritha = activePersona === 'haritha';
  const isYobuddy = activePersona === 'yobuddy';

  const avatarSrc = isHaritha
    ? '/src/assets/images/haritha_avatar_1798381124310.jpg'
    : isYobuddy
    ? '/src/assets/images/yobuddy_avatar_1798828369515.jpg'
    : '/src/assets/images/iaspfty_avatar_1798381122053.jpg';

  const personaName = isHaritha ? 'Haritha' : isYobuddy ? 'Yobuddy' : 'Iaspfty';
  const personaRole = isHaritha
    ? 'Calm meditation guide'
    : isYobuddy
    ? 'Mindful yoga coach'
    : 'Energetic routine buddy';

  return (
    <aside
      dir={language.dir || 'ltr'}
      className="flex h-full flex-col border-l border-[var(--line)] bg-[var(--surface)]"
    >
      {/* Companion Switcher Header */}
      <div className="border-b border-[var(--line)] px-5 py-4 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-full overflow-hidden border border-[var(--line)] bg-[var(--surface-muted)] shrink-0">
              {!avatarErr[activePersona] ? (
                <img
                  src={avatarSrc}
                  alt={`${personaName} companion emblem`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setAvatarErr((prev) => ({ ...prev, [activePersona]: true }))
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[var(--accent)]">
                  {isHaritha ? <Leaf className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-semibold text-[var(--ink)] truncate">
                {personaName}
              </div>
              <div className="text-xs text-[var(--ink-muted)] truncate">
                {personaRole} · {language.native}
              </div>
            </div>
          </div>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close companion panel"
              className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] xl:hidden cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Select AI companion"
          className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface-muted)] p-1"
        >
          <button
            role="tab"
            aria-selected={activePersona === 'iaspfty'}
            type="button"
            onClick={() => onSwitchPersona('iaspfty')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activePersona === 'iaspfty'
                ? 'bg-white text-[#131b2e] shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Iaspfty
          </button>
          <button
            role="tab"
            aria-selected={isYobuddy}
            type="button"
            onClick={() => onSwitchPersona('yobuddy')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isYobuddy
                ? 'bg-white text-[#b45309] shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Yobuddy
          </button>
          <button
            role="tab"
            aria-selected={isHaritha}
            type="button"
            onClick={() => onSwitchPersona('haritha')}
            className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isHaritha
                ? 'bg-white text-[#0f766e] shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Haritha
          </button>
        </div>
      </div>

      {/* Chat Stream */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-5 py-5 space-y-5 bg-[var(--canvas)]"
      >
        {showHooponopono && (
          <div
            key={hooponoponoPulse}
            role="status"
            className="rounded-xl border border-[var(--line)] bg-[var(--accent-soft)]/75 p-4 space-y-1.5 relative"
          >
            <button
              type="button"
              onClick={() => setShowHooponopono(false)}
              aria-label="Hide Hoʻoponopono affirmation"
              className="absolute right-2.5 top-2.5 rounded-md p-1 text-[var(--ink-muted)] hover:bg-white/70 hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] pr-6">
              <Heart className="w-3.5 h-3.5 shrink-0" />
              <span>{personaName} · Mental Wellness Check-in</span>
            </div>
            <p className="font-display text-sm font-semibold leading-snug text-[var(--ink)] pr-4">
              {HOOPONOPONO_MESSAGE}
            </p>
            <p className="text-xs font-medium text-[var(--accent)]">
              {HOOPONOPONO_CREDIT}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
              {HOOPONOPONO_NOTE}
            </p>
          </div>
        )}

        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--accent)] px-4 py-2.5 text-sm leading-relaxed text-white">
                  {msg.text}
                </div>
              </div>
            );
          }

          const msgIsHaritha = msg.persona === 'haritha';
          const msgIsYobuddy = msg.persona === 'yobuddy';
          if (msg.isError) {
            return (
              <div
                key={msg.id}
                className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#991b1b]"
              >
                {msg.mainResponse}
              </div>
            );
          }

          return (
            <article
              key={msg.id}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span
                  className={`font-semibold ${
                    msgIsHaritha
                      ? 'text-[#0f766e]'
                      : msgIsYobuddy
                      ? 'text-[#b45309]'
                      : 'text-[#2563eb]'
                  }`}
                >
                  {msgIsHaritha ? 'Haritha' : msgIsYobuddy ? 'Yobuddy' : 'Iaspfty'}
                </span>
                {msg.actionNotice && (
                  <span className="text-[11px] font-medium text-[#0f766e]">
                    {msg.actionNotice}
                  </span>
                )}
              </div>

              {/* 1. Summary */}
              {msg.summary && (
                <div className="space-y-0.5">
                  <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                    {ui.summaryLabel}
                  </div>
                  <p className="text-xs font-medium text-[var(--ink)]">{msg.summary}</p>
                </div>
              )}

              {/* 2. Main Response */}
              {msg.mainResponse && (
                <div className="space-y-0.5 pt-2 border-t border-[var(--line)]">
                  <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                    {ui.mainResponseLabel}
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--ink)] whitespace-pre-line">
                    {msg.mainResponse}
                  </p>
                </div>
              )}

              {/* 3. Enhancements */}
              {msg.enhancements && msg.enhancements.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
                  <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                    {ui.enhancementsLabel}
                  </div>
                  <ul className="space-y-1.5">
                    {msg.enhancements.map((enh, i) => (
                      <li
                        key={`${msg.id}-enh-${i}`}
                        className="text-xs leading-relaxed text-[var(--ink)]"
                      >
                        <span
                          className={`font-semibold ${
                            enh.kind === 'breathing'
                              ? 'text-[#0f766e]'
                              : enh.kind === 'compliment'
                              ? 'text-[#2563eb]'
                              : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {ENHANCEMENT_LABELS[enh.kind] || 'Note'}:{' '}
                        </span>
                        <span>{enh.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 4. Follow-Up Question */}
              {msg.followUpQuestion && (
                <div className="pt-2 border-t border-[var(--line)] space-y-1">
                  <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                    {ui.followUpLabel}
                  </div>
                  <p className="text-xs font-medium text-[var(--accent)]">
                    {msg.followUpQuestion}
                  </p>
                </div>
              )}
            </article>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink-muted)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
            <span>
              {isHaritha
                ? 'Haritha is breathing with you…'
                : isYobuddy
                ? 'Yobuddy is preparing your cue…'
                : 'Iaspfty is thinking…'}
            </span>
          </div>
        )}
      </div>

      {/* Quick Prompts & Composer */}
      <div className="border-t border-[var(--line)] bg-[var(--surface)] p-4 space-y-3 shrink-0">
        {!isOnline && (
          <div className="flex items-center gap-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-1.5 text-[11px] font-medium text-[#92400e]">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline — Hoʻoponopono is ready; live AI chat resumes online.</span>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => onSendMessage(prompt)}
              className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              isHaritha
                ? ui.askPlaceholderHaritha
                : isYobuddy
                ? ui.askPlaceholderYobuddy
                : ui.askPlaceholderIaspfty
            }
            maxLength={2000}
            className="flex-1 min-w-0 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[#8b98ae]"
          />
          <button
            type="submit"
            disabled={loading || !draft.trim()}
            aria-label={ui.send}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </aside>
  );
}
