import { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { WeightEntry, WeightUnit, WellnessHabit } from '../types';
import type { UiStrings } from '../data/languages';
import { formatFriendlyDate, getTodayKey, normalizeWeight } from '../lib/storage';

interface WellnessViewProps {
  weights: WeightEntry[];
  habits: WellnessHabit[];
  weightUnit: WeightUnit;
  goalWeight: number | null;
  ui: UiStrings;
  lastCompliment: string | null;
  onAddWeight: (weight: number, date: string, note: string) => void;
  onDeleteWeight: (id: string) => void;
  onChangeUnit: (unit: WeightUnit) => void;
  onSetGoalWeight: (goal: number | null) => void;
  onToggleHabit: (habitId: string) => void;
  onAskIaspfty: (prompt: string) => void;
}

export function WellnessView({
  weights,
  habits,
  weightUnit,
  goalWeight,
  ui,
  lastCompliment,
  onAddWeight,
  onDeleteWeight,
  onChangeUnit,
  onSetGoalWeight,
  onToggleHabit,
  onAskIaspfty,
}: WellnessViewProps) {
  const today = getTodayKey();
  const [weightInput, setWeightInput] = useState('');
  const [dateInput, setDateInput] = useState(today);
  const [noteInput, setNoteInput] = useState('');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(goalWeight ? String(goalWeight) : '');

  const normalizedEntries = useMemo(
    () =>
      [...weights]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((w) => ({
          ...w,
          displayWeight: normalizeWeight(w.weight, w.unit, weightUnit),
        })),
    [weights, weightUnit]
  );

  const latest = normalizedEntries[normalizedEntries.length - 1] ?? null;
  const first = normalizedEntries[0] ?? null;
  const totalChange =
    latest && first ? Number((latest.displayWeight - first.displayWeight).toFixed(1)) : 0;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(weightInput);
    if (!Number.isFinite(val) || val <= 20 || val >= 400) return;
    onAddWeight(val, dateInput || today, noteInput.trim());
    setWeightInput('');
    setNoteInput('');
  };

  // Build crisp SVG line chart coordinates
  const chartWidth = 640;
  const chartHeight = 190;
  const padX = 36;
  const padY = 24;

  const chartData = useMemo(() => {
    if (normalizedEntries.length === 0) return null;
    const vals = normalizedEntries.map((e) => e.displayWeight);
    if (goalWeight) vals.push(goalWeight);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const span = Math.max(rawMax - rawMin, 1.5);
    const minVal = rawMin - span * 0.18;
    const maxVal = rawMax + span * 0.18;

    const points = normalizedEntries.map((entry, idx) => {
      const x =
        normalizedEntries.length === 1
          ? chartWidth / 2
          : padX + (idx / (normalizedEntries.length - 1)) * (chartWidth - padX * 2);
      const y =
        chartHeight -
        padY -
        ((entry.displayWeight - minVal) / (maxVal - minVal)) * (chartHeight - padY * 2);
      return { ...entry, x, y };
    });

    const goalY =
      goalWeight !== null
        ? chartHeight -
          padY -
          ((goalWeight - minVal) / (maxVal - minVal)) * (chartHeight - padY * 2)
        : null;

    const pathD = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    return { points, pathD, minVal, maxVal, goalY };
  }, [normalizedEntries, goalWeight]);

  return (
    <div className="space-y-8">
      {/* Header + unit toggle */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 max-w-xl">
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            {ui.wellnessTitle}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
            {ui.wellnessSubtitle}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] p-1 shrink-0">
          {(['kg', 'lb'] as WeightUnit[]).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => onChangeUnit(u)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium uppercase transition-colors cursor-pointer ${
                weightUnit === u
                  ? 'bg-white text-[var(--ink)] shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </section>

      {/* Supportive compliment banner */}
      {lastCompliment && (
        <div
          role="status"
          className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-5 py-3.5 text-sm font-medium text-[#131b2e]"
        >
          {lastCompliment}
        </div>
      )}

      {/* Metrics summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Latest check-in</div>
          <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {latest ? `${latest.displayWeight} ${weightUnit}` : '—'}
          </div>
          {latest && (
            <div className="mt-1 text-xs text-[var(--ink-muted)]">
              {formatFriendlyDate(latest.date)}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Change since start</div>
          <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {normalizedEntries.length > 1
              ? `${totalChange > 0 ? `+${totalChange}` : totalChange} ${weightUnit}`
              : '—'}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">
            Tracked with patience & care
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <div className="text-xs text-[var(--ink-muted)]">Gentle target</div>
            <button
              type="button"
              onClick={() => {
                setGoalInput(goalWeight ? String(goalWeight) : '');
                setEditingGoal((prev) => !prev);
              }}
              className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              {editingGoal ? 'Close' : 'Edit'}
            </button>
          </div>
          {editingGoal ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(goalInput);
                onSetGoalWeight(Number.isFinite(parsed) && parsed > 20 ? parsed : null);
                setEditingGoal(false);
              }}
              className="mt-2 flex items-center gap-2"
            >
              <input
                type="number"
                step="0.1"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder={`Goal (${weightUnit})`}
                className="w-24 rounded-md border border-[var(--line)] px-2 py-1 text-sm tabular-nums"
              />
              <button
                type="submit"
                className="rounded-md bg-[var(--accent)] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
              >
                Save
              </button>
            </form>
          ) : (
            <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
              {goalWeight ? `${goalWeight} ${weightUnit}` : 'Flexible'}
            </div>
          )}
        </div>
      </section>

      {/* Chart + Log form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Progress over time
            </h2>
            <button
              type="button"
              onClick={() =>
                onAskIaspfty(
                  'Share two gentle, safe, non-medical everyday wellness tips to support healthy weight habits.'
                )
              }
              className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              Get wellness tips
            </button>
          </div>

          {chartData ? (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto min-w-[360px]"
                role="img"
                aria-label="Weight log trend chart"
              >
                {/* Gentle reference grid */}
                {[0.25, 0.5, 0.75].map((ratio) => {
                  const y = padY + ratio * (chartHeight - padY * 2);
                  return (
                    <line
                      key={ratio}
                      x1={padX}
                      x2={chartWidth - padX}
                      y1={y}
                      y2={y}
                      stroke="#eef2f8"
                      strokeWidth="1"
                    />
                  );
                })}

                {chartData.goalY !== null && (
                  <>
                    <line
                      x1={padX}
                      x2={chartWidth - padX}
                      y1={chartData.goalY}
                      y2={chartData.goalY}
                      stroke="#0f766e"
                      strokeDasharray="4 4"
                      strokeWidth="1.5"
                      opacity="0.7"
                    />
                    <text
                      x={chartWidth - padX}
                      y={chartData.goalY - 6}
                      textAnchor="end"
                      fontSize="11"
                      fill="#0f766e"
                    >
                      Goal {goalWeight} {weightUnit}
                    </text>
                  </>
                )}

                <path
                  d={chartData.pathD}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {chartData.points.map((pt) => (
                  <g key={pt.id}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="5"
                      fill="#ffffff"
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 11}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#131b2e"
                      className="font-mono"
                    >
                      {pt.displayWeight}
                    </text>
                    <text
                      x={pt.x}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {formatFriendlyDate(pt.date)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
              Add your first check-in to start seeing your gentle trend line.
            </div>
          )}
        </section>

        {/* Log Check-in Form */}
        <form
          onSubmit={handleAdd}
          className="lg:col-span-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
            Log check-in
          </h2>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Weight ({weightUnit})
            </span>
            <input
              type="number"
              step="0.1"
              min="20"
              max="400"
              required
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder={weightUnit === 'kg' ? '72.5' : '159.8'}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Date</span>
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Friendly note (optional)
            </span>
            <input
              type="text"
              maxLength={100}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="e.g. Good energy after morning walk"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)]"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Save check-in</span>
          </button>

          <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Saved privately in your browser for everyday wellness awareness only — not medical advice.
          </p>
        </form>
      </div>

      {/* Healthy habits + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
          <div className="border-b border-[var(--line)] px-6 py-4">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Gentle daily habits
            </h2>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {habits.map((h) => {
              const done = h.completedDates.includes(today);
              return (
                <li
                  key={h.id}
                  className="flex items-start gap-3.5 px-6 py-4 hover:bg-[#f8fafd] transition-colors"
                >
                  <button
                    type="button"
                    aria-label={done ? `Uncheck ${h.label}` : `Check ${h.label}`}
                    onClick={() => onToggleHabit(h.id)}
                    className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      done
                        ? 'border-[#0f766e] bg-[#0f766e] text-white'
                        : 'border-[#c5cfdf] bg-white hover:border-[#0f766e]'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        done ? 'text-[#0f766e]' : 'text-[var(--ink)]'
                      }`}
                    >
                      {h.label}
                    </div>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">{h.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="lg:col-span-6 rounded-xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
          <div className="border-b border-[var(--line)] px-6 py-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Check-in history
            </h2>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {normalizedEntries.length} entries
            </span>
          </div>
          {normalizedEntries.length === 0 ? (
            <div className="px-6 py-8 text-sm text-[var(--ink-muted)] text-center">
              No check-ins yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--line)] max-h-72 overflow-y-auto">
              {[...normalizedEntries].reverse().map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-4 px-6 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-mono font-medium tabular-nums text-[var(--ink)]">
                        {entry.displayWeight} {weightUnit}
                      </span>
                      <span aria-hidden="true" className="text-[var(--ink-muted)]">
                        ·
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">
                        {formatFriendlyDate(entry.date)}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
                        {entry.note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Remove entry"
                    onClick={() => onDeleteWeight(entry.id)}
                    className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[#fee2e2] hover:text-[#b91c1c] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
