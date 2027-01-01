import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { UiStrings } from '../data/languages';
import { playCalmBowl } from '../lib/sound';
import { AudioTrackBar } from './AudioTrackBar';

interface YogaViewProps {
  ui: UiStrings;
  soundEnabled: boolean;
  onLogYogaSession: (minutes: number, note: string) => void;
  onAskYobuddy: (prompt: string) => void;
}

interface YogaPose {
  name: string;
  sanskrit: string;
  seconds: number;
  breathCue: string;
  alignment: string;
  modification: string;
}

interface YogaFlow {
  id: string;
  title: string;
  focus: string;
  level: string;
  poses: YogaPose[];
}

const YOGA_FLOWS: YogaFlow[] = [
  {
    id: 'morning',
    title: 'Morning Sun Wake-Up',
    focus: 'Mobility & gentle energy',
    level: 'Beginner',
    poses: [
      {
        name: 'Mountain Pose',
        sanskrit: 'Tadasana',
        seconds: 40,
        breathCue: 'Inhale tall through the crown · exhale shoulders down',
        alignment: 'Feet hip-width apart, soft knees, ribcage stacked over pelvis.',
        modification: 'Keep eyes softly open or gaze at a steady spot ahead.',
      },
      {
        name: 'Cat–Cow Flow',
        sanskrit: 'Marjaryasana–Bitilasana',
        seconds: 60,
        breathCue: 'Inhale belly drops, chest lifts · exhale spine rounds gently',
        alignment: 'Wrists under shoulders, knees under hips, move slowly with breath.',
        modification: 'Fold a towel under knees or perform seated in a chair.',
      },
      {
        name: 'Downward-Facing Dog',
        sanskrit: 'Adho Mukha Svanasana',
        seconds: 45,
        breathCue: 'Slow, steady breaths through the nose',
        alignment: 'Press firmly through palms, lengthen spine, heels melt softly down.',
        modification: 'Bend knees generously or keep hands elevated on a sturdy table.',
      },
      {
        name: 'Warrior II',
        sanskrit: 'Virabhadrasana II',
        seconds: 60,
        breathCue: 'Inhale broaden arms · exhale sink lightly into front knee',
        alignment: 'Front knee tracks over ankle, gaze softens past front fingertips.',
        modification: 'Shorten your stance for steady comfort and balance.',
      },
    ],
  },
  {
    id: 'desk',
    title: 'Desk & Spine Reset',
    focus: 'Neck, shoulders & lower back',
    level: 'All levels',
    poses: [
      {
        name: 'Seated Neck & Shoulder Rolls',
        sanskrit: 'Griva Sanchalana',
        seconds: 45,
        breathCue: 'Exhale drop right ear toward shoulder · inhale rise softly',
        alignment: 'Sit tall with jaw relaxed and hands resting lightly on thighs.',
        modification: 'Keep circles small — never force range of motion.',
      },
      {
        name: 'Seated Side Bend',
        sanskrit: 'Parsva Sukhasana',
        seconds: 50,
        breathCue: 'Inhale reach top arm up · exhale arc gently to the side',
        alignment: 'Keep both sit-bones anchored evenly as you switch sides halfway.',
        modification: 'Rest bottom hand on a chair armrest for steady support.',
      },
      {
        name: 'Gentle Seated Twist',
        sanskrit: 'Parivrtta Sukhasana',
        seconds: 50,
        breathCue: 'Inhale lengthen spine · exhale rotate softly from mid-back',
        alignment: 'Keep neck neutral and turn only as far as feels easy.',
        modification: 'Pause facing forward if your lower back feels tight.',
      },
      {
        name: 'Standing Forward Fold',
        sanskrit: 'Uttanasana',
        seconds: 45,
        breathCue: 'Exhale release head and jaw toward the floor',
        alignment: 'Hinge from the hips, bend knees generously, relax arms.',
        modification: 'Place hands on shins, blocks, or a chair seat.',
      },
    ],
  },
  {
    id: 'evening',
    title: 'Calm Evening Unwind',
    focus: 'Release tension before rest',
    level: 'Restorative',
    poses: [
      {
        name: 'Child’s Pose',
        sanskrit: 'Balasana',
        seconds: 60,
        breathCue: 'Inhale wide into back ribs · long slow exhale',
        alignment: 'Big toes touch, knees comfortable, forehead resting down.',
        modification: 'Rest forehead on stacked fists or place a pillow beneath your chest.',
      },
      {
        name: 'Low Lunge',
        sanskrit: 'Anjaneyasana',
        seconds: 60,
        breathCue: 'Inhale lift heart · exhale soften front hip',
        alignment: 'Switch sides halfway; keep front knee stacked above ankle.',
        modification: 'Pad your back knee with a folded blanket.',
      },
      {
        name: 'Supine Figure-4',
        sanskrit: 'Sucirandhrasana',
        seconds: 60,
        breathCue: 'Steady breath · soften shoulders into the mat',
        alignment: 'Cross ankle over opposite thigh; keep neck long on the floor.',
        modification: 'Keep the bottom foot grounded on the mat.',
      },
      {
        name: 'Easy Rest Pose',
        sanskrit: 'Savasana',
        seconds: 60,
        breathCue: 'Release effort and breathe naturally',
        alignment: 'Palms up, eyes closed or soft, let feet fall outward naturally.',
        modification: 'Slide a cushion under your knees to ease your lower back.',
      },
    ],
  },
];

export function YogaView({
  ui,
  soundEnabled,
  onLogYogaSession,
  onAskYobuddy,
}: YogaViewProps) {
  const [flowId, setFlowId] = useState(YOGA_FLOWS[0].id);
  const [poseIdx, setPoseIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);
  const [loggedNote, setLoggedNote] = useState<string | null>(null);

  const flow = YOGA_FLOWS.find((f) => f.id === flowId) ?? YOGA_FLOWS[0];
  const pose = flow.poses[poseIdx] ?? flow.poses[0];
  const [remaining, setRemaining] = useState(pose.seconds);
  const totalSeconds = flow.poses.reduce((sum, p) => sum + p.seconds, 0);

  useEffect(() => {
    setRunning(false);
    setPoseIdx(0);
    setRemaining(flow.poses[0].seconds);
  }, [flowId, flow]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) return prev - 1;
        if (poseIdx < flow.poses.length - 1) {
          const next = poseIdx + 1;
          setPoseIdx(next);
          if (soundEnabled) playCalmBowl();
          return flow.poses[next].seconds;
        }
        setRunning(false);
        if (soundEnabled) playCalmBowl();
        const mins = Math.max(1, Math.round(totalSeconds / 60));
        onLogYogaSession(mins, `${flow.title} with Yobuddy`);
        setLoggedNote(`Flow complete! Logged ${mins} min of yoga to your Sports tracker.`);
        window.setTimeout(() => setLoggedNote(null), 6000);
        return flow.poses[poseIdx].seconds;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, poseIdx, flow, soundEnabled, totalSeconds, onLogYogaSession]);

  const jumpToPose = (nextIdx: number) => {
    const safe = Math.max(0, Math.min(nextIdx, flow.poses.length - 1));
    setPoseIdx(safe);
    setRemaining(flow.poses[safe].seconds);
  };

  const handleLogManual = () => {
    const mins = Math.max(1, Math.round(totalSeconds / 60));
    onLogYogaSession(mins, `${flow.title} with Yobuddy`);
    if (soundEnabled) playCalmBowl();
    setLoggedNote(`Logged ${mins} min of "${flow.title}" to today's activity.`);
    window.setTimeout(() => setLoggedNote(null), 5000);
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-8">
      {/* Editorial Yobuddy Hero */}
      <section className="rounded-2xl border border-[#e7dcc8] bg-[#fcfaf5] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-start gap-4 min-w-0">
          <div className="h-14 w-14 rounded-full overflow-hidden border border-[#e7dcc8] bg-white shrink-0">
            {!avatarErr ? (
              <img
                src="/src/assets/images/yobuddy_avatar_1798828369515.jpg"
                alt="Yobuddy yoga coach emblem"
                referrerPolicy="no-referrer"
                onError={() => setAvatarErr(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#b45309]">
                <Sun className="w-6 h-6" />
              </div>
            )}
          </div>
          <div className="space-y-1.5 min-w-0">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#241d11]">
              {ui.yogaTitle}
            </h1>
            <p className="text-[15px] leading-relaxed text-[#6b5e47] max-w-xl">
              {ui.yogaSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskYobuddy(
              `Guide me step-by-step through "${flow.title}" with calm breathing cues and gentle modifications.`
            )
          }
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#b45309] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#92400e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ask Yobuddy</span>
        </button>
      </section>

      {loggedNote && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-sm font-medium text-[#065f46]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{loggedNote}</span>
        </div>
      )}

      {/* Flow Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {YOGA_FLOWS.map((f) => {
          const active = f.id === flowId;
          const mins = Math.max(1, Math.round(f.poses.reduce((s, p) => s + p.seconds, 0) / 60));
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFlowId(f.id)}
              className={`rounded-xl border p-5 text-left transition-colors cursor-pointer space-y-1.5 ${
                active
                  ? 'border-[#b45309] bg-[#fef3c7]/45'
                  : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span>{f.level}</span>
                <span className="font-mono tabular-nums">~{mins} min</span>
              </div>
              <div className="font-display text-base font-semibold text-[var(--ink)]">
                {f.title}
              </div>
              <div className="text-xs text-[var(--ink-muted)]">{f.focus}</div>
            </button>
          );
        })}
      </div>

      {/* Interactive Pose Player */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#b45309]">
                Pose {poseIdx + 1} of {flow.poses.length} · {pose.sanskrit}
              </div>
              <h2 className="font-display text-2xl font-semibold text-[var(--ink)]">
                {pose.name}
              </h2>
            </div>
            <div className="font-mono text-3xl font-semibold tabular-nums text-[#b45309]">
              {formatClock(remaining)}
            </div>
          </div>

          <div className="space-y-3 border-y border-[var(--line)] py-5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Breath cue
              </div>
              <p className="mt-1 text-sm font-medium text-[var(--ink)]">{pose.breathCue}</p>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Alignment
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                {pose.alignment}
              </p>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Gentle modification
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                {pose.modification}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={poseIdx === 0}
                onClick={() => jumpToPose(poseIdx - 1)}
                aria-label="Previous pose"
                className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!running && soundEnabled && remaining === pose.seconds) {
                    playCalmBowl();
                  }
                  setRunning((r) => !r);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#b45309] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#92400e] transition-colors cursor-pointer"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'Pause pose' : 'Start pose'}</span>
              </button>
              <button
                type="button"
                disabled={poseIdx >= flow.poses.length - 1}
                onClick={() => jumpToPose(poseIdx + 1)}
                aria-label="Next pose"
                className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setRemaining(pose.seconds);
                }}
                aria-label="Reset pose timer"
                className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleLogManual}
              className="text-xs font-medium text-[#b45309] hover:text-[#92400e] cursor-pointer whitespace-nowrap"
            >
              Log flow to Sports
            </button>
          </div>
        </section>

        {/* Sequence list & quick Yobuddy prompts */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-[var(--ink)]">
              Sequence poses
            </h3>
            <ul className="divide-y divide-[var(--line)]">
              {flow.poses.map((p, idx) => (
                <li key={p.name}>
                  <button
                    type="button"
                    onClick={() => jumpToPose(idx)}
                    className={`w-full flex items-center justify-between py-2.5 text-left text-sm cursor-pointer transition-colors ${
                      idx === poseIdx
                        ? 'font-semibold text-[#b45309]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <span>
                      {idx + 1}. {p.name}
                    </span>
                    <span className="font-mono text-xs tabular-nums">{p.seconds}s</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-[var(--ink)]">
              Ask Yobuddy
            </h3>
            <div className="flex flex-col divide-y divide-[var(--line)]">
              {[
                'Give me a 5-minute gentle stretch for tight hips and lower back.',
                'What are easy chair-friendly alternatives for standing poses?',
                'Suggest a calm evening yoga flow for better relaxation.',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onAskYobuddy(prompt)}
                  className="py-2.5 text-left text-sm text-[var(--ink-muted)] hover:text-[#b45309] transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Personal Yoga Music Upload & Player */}
      <AudioTrackBar
        category="yoga"
        title="Yoga & stretch music"
        subtitle="Add your own calm instrumental or flow tracks to play during sessions with Yobuddy."
        addButtonLabel="Add yoga song"
        accentColor="#b45309"
      />

      <p className="text-xs text-[var(--ink-muted)]">
        General wellness movement only — not medical advice. Ease off or pause anytime if a posture causes discomfort or pinching.
      </p>
    </div>
  );
}
