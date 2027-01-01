import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, ArrowLeft } from 'lucide-react';
import type { UiStrings } from '../data/languages';
import { playCalmBowl } from '../lib/sound';
import { AudioTrackBar } from './AudioTrackBar';

interface MeditationViewProps {
  ui: UiStrings;
  soundEnabled: boolean;
  onAskHaritha: (prompt: string) => void;
  onReturnToRoutine: () => void;
}

interface BreathPattern {
  id: string;
  label: string;
  description: string;
  phases: Array<{ label: string; seconds: number; scale: number }>;
}

const BREATH_PATTERNS: BreathPattern[] = [
  {
    id: 'calm',
    label: 'Gentle 4–4–6',
    description: 'Longer exhale softly eases tension and slows racing thoughts.',
    phases: [
      { label: 'Inhale slowly', seconds: 4, scale: 1.24 },
      { label: 'Hold gently', seconds: 4, scale: 1.24 },
      { label: 'Exhale softly', seconds: 6, scale: 0.92 },
    ],
  },
  {
    id: 'box',
    label: 'Box 4–4–4–4',
    description: 'Balanced rhythm to steady focus and quiet the mind.',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.22 },
      { label: 'Hold', seconds: 4, scale: 1.22 },
      { label: 'Exhale', seconds: 4, scale: 0.92 },
      { label: 'Rest', seconds: 4, scale: 0.92 },
    ],
  },
  {
    id: 'unwind',
    label: 'Evening 4–7–8',
    description: 'Restful cadence well suited for winding down after a full day.',
    phases: [
      { label: 'Inhale quietly', seconds: 4, scale: 1.24 },
      { label: 'Hold softly', seconds: 7, scale: 1.24 },
      { label: 'Release breath', seconds: 8, scale: 0.9 },
    ],
  },
];

const GROUNDING_STEPS = [
  { count: 5, sense: 'See', prompt: 'Notice five gentle details around you — light, textures, or calm colors.' },
  { count: 4, sense: 'Touch', prompt: 'Feel four things touching you: the chair, your feet on the floor, your clothing.' },
  { count: 3, sense: 'Hear', prompt: 'Listen softly for three subtle sounds nearby or far away.' },
  { count: 2, sense: 'Smell', prompt: 'Take one unhurried breath and notice two faint scents in the air.' },
  { count: 1, sense: 'Appreciate', prompt: 'Name one quiet kindness or comfort in this exact moment.' },
];

export function MeditationView({
  ui,
  soundEnabled,
  onAskHaritha,
  onReturnToRoutine,
}: MeditationViewProps) {
  const [patternId, setPatternId] = useState(BREATH_PATTERNS[0].id);
  const [running, setRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [remaining, setRemaining] = useState(BREATH_PATTERNS[0].phases[0].seconds);
  const [rounds, setRounds] = useState(0);
  const [groundingIdx, setGroundingIdx] = useState(0);
  const [bannerError, setBannerError] = useState(false);

  const pattern = BREATH_PATTERNS.find((p) => p.id === patternId) ?? BREATH_PATTERNS[0];
  const currentPhase = pattern.phases[phaseIdx] ?? pattern.phases[0];

  useEffect(() => {
    setRunning(false);
    setPhaseIdx(0);
    setRemaining(pattern.phases[0].seconds);
    setRounds(0);
  }, [patternId, pattern]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) return prev - 1;
        const nextIdx = (phaseIdx + 1) % pattern.phases.length;
        setPhaseIdx(nextIdx);
        if (nextIdx === 0) {
          setRounds((r) => r + 1);
          if (soundEnabled) playCalmBowl();
        }
        return pattern.phases[nextIdx].seconds;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, phaseIdx, pattern, soundEnabled]);

  const handleToggle = () => {
    if (!running && soundEnabled && rounds === 0 && phaseIdx === 0) {
      playCalmBowl();
    }
    setRunning((r) => !r);
  };

  const handleReset = () => {
    setRunning(false);
    setPhaseIdx(0);
    setRemaining(pattern.phases[0].seconds);
    setRounds(0);
  };

  return (
    <div className="space-y-8">
      {/* Serene editorial banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[#e6f2f0]">
        {!bannerError ? (
          <img
            src="/src/assets/images/haritha_calm_banner_1798381121719.jpg"
            alt="Sunlit morning meditation sanctuary with linen curtains and soft plant shadows"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="h-56 w-full object-cover object-center"
          />
        ) : (
          <div className="h-56 w-full bg-gradient-to-br from-[#e6f2f0] via-[#f2f8f7] to-[#d6e6e3]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b2724]/75 via-[#0b2724]/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl text-white">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              {ui.meditationTitle}
            </h1>
            <p className="text-sm text-white/90 leading-relaxed">{ui.meditationSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onReturnToRoutine}
            className="inline-flex items-center gap-2 rounded-lg bg-white/95 px-4 py-2 text-sm font-medium text-[#112422] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{ui.switchToIaspfty}</span>
          </button>
        </div>
      </section>

      {/* Breathing Companion & Grounding */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Guided breathing pacer */}
        <section className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                Guided breathing
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">{pattern.description}</p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] p-1 shrink-0">
              {BREATH_PATTERNS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPatternId(p.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    patternId === p.id
                      ? 'bg-white text-[var(--ink)] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center py-6">
            <div className="relative flex h-48 w-48 items-center justify-center">
              <div
                className="absolute inset-4 rounded-full bg-[#ccfbf1] transition-transform ease-in-out"
                style={{
                  transform: `scale(${running ? currentPhase.scale : 1})`,
                  transitionDuration: running ? `${currentPhase.seconds}s` : '400ms',
                }}
              />
              <div
                className="relative flex h-32 w-32 flex-col items-center justify-center rounded-full border border-[#99f6e4] bg-white transition-transform ease-in-out"
                style={{
                  transform: `scale(${running ? 0.94 + (currentPhase.scale - 1) * 0.4 : 1})`,
                  transitionDuration: running ? `${currentPhase.seconds}s` : '400ms',
                }}
              >
                <span className="font-mono text-3xl font-medium tabular-nums text-[#0f766e]">
                  {remaining}
                </span>
                <span className="mt-1 text-xs font-medium text-[#115e59] text-center px-2">
                  {running ? currentPhase.label : 'Ready'}
                </span>
              </div>
            </div>
            <p className="mt-4 text-xs text-[var(--ink-muted)] tabular-nums">
              {rounds} completed {rounds === 1 ? 'cycle' : 'cycles'}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggle}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#115e59] transition-colors cursor-pointer"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? 'Pause' : 'Start breathing'}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] px-4 py-2.5 text-sm font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>
        </section>

        {/* Grounding & Guided Session prompts */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                5-4-3-2-1 Grounding
              </h2>
              <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                Step {groundingIdx + 1} / 5
              </span>
            </div>

            <div className="space-y-2 py-2">
              <div className="font-display text-2xl font-semibold text-[#0f766e]">
                {GROUNDING_STEPS[groundingIdx].count} · {GROUNDING_STEPS[groundingIdx].sense}
              </div>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                {GROUNDING_STEPS[groundingIdx].prompt}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]">
              <button
                type="button"
                disabled={groundingIdx === 0}
                onClick={() => setGroundingIdx((i) => Math.max(0, i - 1))}
                className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() =>
                  setGroundingIdx((i) => (i + 1) % GROUNDING_STEPS.length)
                }
                className="rounded-lg bg-[var(--surface-muted)] px-3.5 py-1.5 text-xs font-medium text-[#0f766e] hover:bg-[#d6e6e3] transition-colors cursor-pointer"
              >
                {groundingIdx === GROUNDING_STEPS.length - 1 ? 'Start again' : 'Next step'}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[var(--ink)]">
              Ask Haritha to guide you
            </h2>
            <div className="flex flex-col divide-y divide-[var(--line)]">
              {[
                'Guide me through a calm 2-minute morning meditation.',
                'Help me relax my shoulders and ease stress softly.',
                'Give me a peaceful bedtime wind-down reflection.',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onAskHaritha(prompt)}
                  className="py-2.5 text-left text-sm text-[var(--ink-muted)] hover:text-[#0f766e] transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Personal Meditation Music Player */}
      <AudioTrackBar
        category="meditation"
        title="Meditation & calm music"
        subtitle="Upload your own soothing songs or gentle sounds to loop during sessions with Haritha."
        addButtonLabel="Add meditation song"
        accentColor="#0f766e"
      />
    </div>
  );
}
