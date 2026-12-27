import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type { DayRecord } from '../types';
import type { UiStrings } from '../data/languages';
import { calculateStreak, getTodayKey, shiftDateKey } from '../lib/storage';

interface CalendarViewProps {
  dayHistory: Record<string, DayRecord>;
  todayCompleted: number;
  todayTotal: number;
  ui: UiStrings;
  onAskIaspfty: (prompt: string) => void;
}

type PeriodView = 'daily' | 'weekly' | 'monthly';

export function CalendarView({
  dayHistory,
  todayCompleted,
  todayTotal,
  ui,
  onAskIaspfty,
}: CalendarViewProps) {
  const [period, setPeriod] = useState<PeriodView>('monthly');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());

  const mergedHistory = useMemo(() => {
    const todayKey = getTodayKey();
    return {
      ...dayHistory,
      [todayKey]: {
        date: todayKey,
        completedCount: todayCompleted,
        totalCount: todayTotal,
      },
    };
  }, [dayHistory, todayCompleted, todayTotal]);

  const { current: currentStreak, best: bestStreak } = useMemo(
    () => calculateStreak(mergedHistory),
    [mergedHistory]
  );

  // Weekly calculation (last 7 days vs prior 7 days)
  const weeklyStats = useMemo(() => {
    let thisDone = 0;
    let thisTotal = 0;
    const days: { key: string; label: string; done: number; total: number; rate: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const key = shiftDateKey(i);
      const [y, m, d] = key.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const rec = mergedHistory[key] ?? { date: key, completedCount: 0, totalCount: Math.max(todayTotal, 1) };
      const total = Math.max(rec.totalCount, rec.completedCount, 0);
      const rate = total > 0 ? Math.round((rec.completedCount / total) * 100) : 0;
      thisDone += rec.completedCount;
      thisTotal += total;
      days.push({
        key,
        label: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        done: rec.completedCount,
        total,
        rate,
      });
    }

    let prevDone = 0;
    let prevTotal = 0;
    for (let i = 13; i >= 7; i--) {
      const key = shiftDateKey(i);
      const rec = mergedHistory[key];
      if (rec) {
        prevDone += rec.completedCount;
        prevTotal += Math.max(rec.totalCount, rec.completedCount);
      }
    }

    const thisRate = thisTotal > 0 ? Math.round((thisDone / thisTotal) * 100) : 0;
    const prevRate = prevTotal > 0 ? Math.round((prevDone / prevTotal) * 100) : thisRate;
    return { days, thisRate, delta: thisRate - prevRate, thisDone, thisTotal };
  }, [mergedHistory, todayTotal]);

  // Monthly grid calculation
  const monthData = useMemo(() => {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const year = target.getFullYear();
    const month = target.getMonth();
    const label = target.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const firstWeekday = target.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ key: string | null; day: number | null; record: DayRecord | null; rate: number }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ key: null, day: null, record: null, rate: 0 });
    }
    let activeDays = 0;
    let sumRate = 0;
    let trackedDays = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const record = mergedHistory[key] ?? null;
      const rate =
        record && record.totalCount > 0
          ? Math.min(100, Math.round((record.completedCount / record.totalCount) * 100))
          : 0;
      if (record && record.completedCount > 0) activeDays += 1;
      if (record && record.totalCount > 0) {
        sumRate += rate;
        trackedDays += 1;
      }
      cells.push({ key, day: d, record, rate });
    }

    const avgRate = trackedDays > 0 ? Math.round(sumRate / trackedDays) : 0;
    return { label, cells, activeDays, avgRate };
  }, [monthOffset, mergedHistory]);

  const selectedRecord = mergedHistory[selectedDateKey] ?? null;
  const todayRate = todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0;
  const encouragement =
    weeklyStats.delta > 0
      ? `Your consistency climbed +${weeklyStats.delta}% this week. Keep riding that bright wave!`
      : weeklyStats.delta < 0
      ? `Progress dipped gently (${weeklyStats.delta}% vs last week) — totally okay. Every fresh day counts, and small wins rebuild momentum fast.`
      : `Steady, dependable rhythm this week at ${weeklyStats.thisRate}% completion. Consistency is your superpower.`;

  const getHeatBg = (rate: number) => {
    if (rate >= 100) return 'bg-[#2563eb] text-white border-[#2563eb]';
    if (rate >= 65) return 'bg-[#dbeafe] text-[#1e3a8a] border-[#bfdbfe]';
    if (rate > 0) return 'bg-[#eff6ff] text-[#1d4ed8] border-[#dbeafe]';
    return 'bg-white text-[var(--ink-muted)] border-[var(--line)]';
  };

  return (
    <div className="space-y-8">
      {/* Header + Segmented View Control */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 max-w-xl">
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            {ui.calendarTitle}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
            {ui.calendarSubtitle}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Calendar view mode"
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] p-1 shrink-0"
        >
          {(['daily', 'weekly', 'monthly'] as PeriodView[]).map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={period === tab}
              type="button"
              onClick={() => setPeriod(tab)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === tab
                  ? 'bg-white text-[var(--ink)] shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Current streak</div>
          <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Best streak</div>
          <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {bestStreak} {bestStreak === 1 ? 'day' : 'days'}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">
            {period === 'daily' ? 'Today rate' : period === 'weekly' ? '7-day consistency' : 'Month average'}
          </div>
          <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {period === 'daily'
              ? `${todayRate}%`
              : period === 'weekly'
              ? `${weeklyStats.thisRate}%`
              : `${monthData.avgRate}%`}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="text-xs text-[var(--ink-muted)]">Weekly trend</div>
          <div className="mt-1.5 flex items-center gap-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {weeklyStats.delta > 0 ? (
              <TrendingUp className="w-5 h-5 text-[#16a34a]" />
            ) : weeklyStats.delta < 0 ? (
              <TrendingDown className="w-5 h-5 text-[#d97706]" />
            ) : (
              <Minus className="w-5 h-5 text-[#64748b]" />
            )}
            <span>{weeklyStats.delta > 0 ? `+${weeklyStats.delta}%` : `${weeklyStats.delta}%`}</span>
          </div>
        </div>
      </section>

      {/* Supportive feedback strip */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-6 py-4">
        <p className="text-sm text-[var(--ink)]">{encouragement}</p>
        <button
          type="button"
          onClick={() =>
            onAskIaspfty(
              `Review my progress (${currentStreak}-day streak, ${weeklyStats.thisRate}% this week, trend ${weeklyStats.delta}%) and give me warm feedback.`
            )
          }
          className="text-sm font-medium text-[var(--accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ask Iaspfty for insights
        </button>
      </section>

      {/* Period content */}
      {period === 'daily' && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Today&apos;s snapshot
            </h2>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {getTodayKey()}
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--ink-muted)]">Completed tasks</span>
              <span className="font-mono font-medium tabular-nums text-[var(--ink)]">
                {todayCompleted} of {todayTotal} ({todayRate}%)
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${todayRate}%` }}
              />
            </div>
          </div>

          <p className="text-sm text-[var(--ink-muted)]">
            {todayCompleted === todayTotal && todayTotal > 0
              ? 'Incredible! You checked off every item planned for today.'
              : todayCompleted > 0
              ? `Great start! Only ${Math.max(0, todayTotal - todayCompleted)} task(s) left for a full day.`
              : 'Your day is wide open. Completing even one task starts a bright chain reaction.'}
          </p>
        </section>
      )}

      {period === 'weekly' && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Last 7 days
            </h2>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {weeklyStats.thisDone} / {weeklyStats.thisTotal} tasks finished
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-48 pt-4">
            {weeklyStats.days.map((d) => {
              const isToday = d.key === getTodayKey();
              return (
                <div key={d.key} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                    {d.rate}%
                  </span>
                  <div className="w-full max-w-[44px] h-32 rounded-lg bg-[var(--surface-muted)] flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        isToday ? 'bg-[var(--accent)]' : d.rate >= 75 ? 'bg-[#3b82f6]' : 'bg-[#93c5fd]'
                      }`}
                      style={{ height: `${Math.max(d.rate, d.done > 0 ? 12 : 0)}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs ${
                      isToday ? 'font-semibold text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {period === 'monthly' && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                {monthData.label}
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                {monthData.activeDays} active day{monthData.activeDays === 1 ? '' : 's'} this month
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthOffset((m) => m - 1)}
                className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthOffset((m) => m + 1)}
                className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-[var(--ink-muted)]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {monthData.cells.map((cell, idx) => {
              if (!cell.key || cell.day === null) {
                return <div key={`empty-${idx}`} className="h-12" />;
              }
              const isSelected = selectedDateKey === cell.key;
              const isToday = cell.key === getTodayKey();
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.key!)}
                  className={`h-12 rounded-lg border text-sm font-mono tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${getHeatBg(
                    cell.rate
                  )} ${isSelected ? 'ring-2 ring-[var(--accent)] ring-offset-1' : ''} ${
                    isToday ? 'font-bold' : ''
                  }`}
                >
                  <span>{cell.day}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--line)] pt-4 text-xs text-[var(--ink-muted)]">
            <div>
              <span className="font-medium text-[var(--ink)]">{selectedDateKey}</span>
              <span aria-hidden="true" className="mx-2">
                ·
              </span>
              {selectedRecord ? (
                <span className="tabular-nums">
                  {selectedRecord.completedCount} of {selectedRecord.totalCount} tasks done
                </span>
              ) : (
                <span>No routine recorded yet on this day</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span>Quiet</span>
              <span className="h-3 w-3 rounded bg-white border border-[var(--line)] inline-block" />
              <span className="h-3 w-3 rounded bg-[#eff6ff] border border-[#dbeafe] inline-block" />
              <span className="h-3 w-3 rounded bg-[#dbeafe] border border-[#bfdbfe] inline-block" />
              <span className="h-3 w-3 rounded bg-[#2563eb] inline-block" />
              <span>Complete</span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
