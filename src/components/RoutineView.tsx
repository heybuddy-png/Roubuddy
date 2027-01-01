import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  Clock,
  Plus,
  Trash2,
  X,
  ArrowRight,
  Wind,
} from 'lucide-react';
import type { RoutineTask } from '../types';
import type { UiStrings } from '../data/languages';
import { formatTime12h, getTodayKey } from '../lib/storage';

interface RoutineViewProps {
  tasks: RoutineTask[];
  streak: number;
  ui: UiStrings;
  lastCelebration: {
    taskTitle: string;
    compliment: string;
    nextTask: RoutineTask | null;
  } | null;
  routineConfirmedNote: string | null;
  onAddTask: (title: string, position1Based: number, reminderTime: string | null) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onMoveTask: (taskId: string, newIndex: number) => void;
  onUpdateReminder: (taskId: string, reminderTime: string | null) => void;
  onDismissCelebration: () => void;
  onAskIaspfty: (prompt: string) => void;
  onSwitchToMeditation: () => void;
}

export function RoutineView({
  tasks,
  streak,
  ui,
  lastCelebration,
  routineConfirmedNote,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onMoveTask,
  onUpdateReminder,
  onDismissCelebration,
  onAskIaspfty,
  onSwitchToMeditation,
}: RoutineViewProps) {
  const today = getTodayKey();
  const [title, setTitle] = useState('');
  const [position, setPosition] = useState<string>('end');
  const [reminder, setReminder] = useState('');
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [editingReminderVal, setEditingReminderVal] = useState('');
  const [showComposer, setShowComposer] = useState(false);
  const [quickChore, setQuickChore] = useState('');
  const [quickReminder, setQuickReminder] = useState('');

  const sortedTasks = [...tasks].sort((a, b) => a.order - b.order);
  const completedCount = sortedTasks.filter((t) => t.completedDates.includes(today)).length;
  const totalCount = sortedTasks.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const nextPending = sortedTasks.find((t) => !t.completedDates.includes(today)) ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    const pos = position === 'end' ? sortedTasks.length + 1 : Number(position);
    onAddTask(cleaned, Number.isFinite(pos) ? pos : sortedTasks.length + 1, reminder || null);
    setTitle('');
    setPosition('end');
    setReminder('');
    setShowComposer(false);
  };

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
    <div className="space-y-8">
      {/* Header & bright progress overview */}
      <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 max-w-xl">
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            {ui.todayFocus}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">{ui.routineSubtitle}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onSwitchToMeditation}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wind className="w-4 h-4 text-[#0f766e]" />
            <span>{ui.switchToHaritha}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowComposer((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{ui.addTask}</span>
          </button>
        </div>
      </section>

      {/* Primary KPI & Next Focus Strip — single elevation */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Progress dial */}
        <div className="flex items-center gap-5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
          <div className="relative h-20 w-20 shrink-0">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="#e8edf5"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center font-mono text-base font-medium tabular-nums text-[var(--ink)]">
              {progressPct}%
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--ink-muted)]">{ui.completedLabel}</div>
            <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
              {completedCount} / {totalCount}
            </div>
            <div className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
              {streak} {ui.streakLabel.toLowerCase()}
            </div>
          </div>
        </div>

        {/* Up next focal anchor */}
        <div className="md:col-span-2 flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
          {nextPending ? (
            <>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="font-medium text-[var(--accent)]">{ui.nextTaskLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Slot {sortedTasks.findIndex((t) => t.id === nextPending.id) + 1} of {totalCount}
                  </span>
                  {nextPending.reminderTime && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTime12h(nextPending.reminderTime)}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <h2 className="font-display text-xl font-semibold text-[var(--ink)] truncate">
                  {nextPending.title}
                </h2>
                <button
                  type="button"
                  onClick={() => onToggleTask(nextPending.id)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Mark done</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-medium text-[#0f766e]">All caught up</div>
                <h2 className="mt-1 font-display text-xl font-semibold text-[var(--ink)]">
                  Every task in today&apos;s routine is complete!
                </h2>
              </div>
              <button
                type="button"
                onClick={onSwitchToMeditation}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-medium text-white hover:bg-[#115e59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Celebrate with breath</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Celebration banner when user completes a task */}
      {lastCelebration && (
        <div
          role="status"
          className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#1d4ed8]">
              Done · {lastCelebration.taskTitle}
            </div>
            <p className="text-[15px] font-medium text-[#131b2e]">
              {lastCelebration.compliment}
            </p>
            {lastCelebration.nextTask ? (
              <p className="text-sm text-[#475569]">
                Next up: <span className="font-medium text-[#131b2e]">{lastCelebration.nextTask.title}</span>
              </p>
            ) : (
              <p className="text-sm text-[#475569]">
                You finished every task on your list today. Time to unwind if you like.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {lastCelebration.nextTask && (
              <button
                type="button"
                onClick={() =>
                  onAskIaspfty(`I finished "${lastCelebration.taskTitle}". Help me focus on "${lastCelebration.nextTask?.title}".`)
                }
                className="rounded-lg bg-[#2563eb] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1d4ed8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Focus next with Iaspfty
              </button>
            )}
            <button
              type="button"
              onClick={onDismissCelebration}
              aria-label="Dismiss compliment"
              className="rounded-lg p-2 text-[#475569] hover:bg-white/70 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Confirmation note after creating/reordering */}
      {routineConfirmedNote && !lastCelebration && (
        <div
          role="status"
          className="rounded-xl border border-[#d6e6e3] bg-[#f2f8f7] px-5 py-3.5 text-sm text-[#112422] flex items-center justify-between gap-4"
        >
          <span>{routineConfirmedNote}</span>
        </div>
      )}

      {/* Add Task Composer */}
      {showComposer && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Add to your ordered routine
            </h2>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <label className="sm:col-span-6 space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Task name</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Evening study"
                autoFocus
                required
                maxLength={120}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[#8b98ae]"
              />
            </label>

            <label className="sm:col-span-3 space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Exact position</span>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2.5 text-sm text-[var(--ink)]"
              >
                {Array.from({ length: sortedTasks.length }, (_, idx) => (
                  <option key={idx + 1} value={String(idx + 1)}>
                    Position {idx + 1}
                  </option>
                ))}
                <option value="end">End ({sortedTasks.length + 1})</option>
              </select>
            </label>

            <label className="sm:col-span-3 space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Reminder time</span>
              <input
                type="time"
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2.5 text-sm text-[var(--ink)] tabular-nums"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              Save task
            </button>
          </div>
        </form>
      )}

      {/* Ordered task list */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Your routine & chore slots
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Add unlimited slots in any exact order — use arrows or the slot selector to rearrange.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
            {completedCount}/{totalCount} done · {totalCount} slots
          </span>
        </div>

        {sortedTasks.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-[var(--ink-muted)]">
              Your routine list is open and ready for your first focus step.
            </p>
            <button
              type="button"
              onClick={() => setShowComposer(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add your first task</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {sortedTasks.map((task, idx) => {
              const isDone = task.completedDates.includes(today);
              const isEditingTime = editingReminderId === task.id;
              return (
                <li
                  key={task.id}
                  className={`flex flex-col sm:flex-row sm:items-center gap-4 px-6 py-4 transition-colors ${
                    isDone ? 'bg-[#fafcff]' : 'hover:bg-[#f8fafd]'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    {/* Complete toggle */}
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={isDone ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
                      className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isDone
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[#c5cfdf] bg-white hover:border-[var(--accent)]'
                      }`}
                    >
                      {isDone && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>

                    {/* Editorial position number */}
                    <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)] w-6 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[15px] font-medium truncate ${
                          isDone ? 'line-through text-[#808ea5]' : 'text-[var(--ink)]'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span>{isDone ? 'Completed' : 'Pending'}</span>
                        {task.reminderTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3" />
                              {formatTime12h(task.reminderTime)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row controls */}
                  <div className="flex items-center gap-1.5 shrink-0 pl-10 sm:pl-0">
                    {isEditingTime ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          value={editingReminderVal}
                          onChange={(e) => setEditingReminderVal(e.target.value)}
                          className="rounded-md border border-[var(--line)] bg-white px-2 py-1 text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateReminder(task.id, editingReminderVal || null);
                            setEditingReminderId(null);
                          }}
                          className="rounded-md bg-[var(--accent)] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                        >
                          Set
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingReminderId(null)}
                          className="rounded-md px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        title="Set or change reminder"
                        onClick={() => {
                          setEditingReminderId(task.id);
                          setEditingReminderVal(task.reminderTime || '');
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">
                          {task.reminderTime ? 'Alarm' : 'Remind'}
                        </span>
                      </button>
                    )}

                    {/* Exact position quick select */}
                    <select
                      aria-label={`Move ${task.title} to position`}
                      value={idx}
                      onChange={(e) => onMoveTask(task.id, Number(e.target.value))}
                      className="rounded-md border border-[var(--line)] bg-white px-2 py-1 text-xs tabular-nums text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {sortedTasks.map((_, slotIdx) => (
                        <option key={slotIdx} value={slotIdx}>
                          #{slotIdx + 1}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${task.title} up`}
                      onClick={() => onMoveTask(task.id, idx - 1)}
                      className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedTasks.length - 1}
                      aria-label={`Move ${task.title} down`}
                      onClick={() => onMoveTask(task.id, idx + 1)}
                      className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => onDeleteTask(task.id)}
                      className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[#fee2e2] hover:text-[#b91c1c] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Unlimited inline quick-add chore slot */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = quickChore.trim();
            if (!cleaned) return;
            onAddTask(cleaned, sortedTasks.length + 1, quickReminder || null);
            setQuickChore('');
            setQuickReminder('');
          }}
          className="flex flex-col sm:flex-row sm:items-center gap-2.5 border-t border-[var(--line)] bg-[var(--canvas)]/60 px-6 py-3.5"
        >
          <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)] w-6 shrink-0 hidden sm:inline">
            {String(sortedTasks.length + 1).padStart(2, '0')}
          </span>
          <input
            type="text"
            value={quickChore}
            onChange={(e) => setQuickChore(e.target.value)}
            placeholder="Add another chore or task slot (no limit)…"
            maxLength={120}
            className="flex-1 min-w-0 rounded-lg border border-[var(--line)] bg-white px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[#8b98ae]"
          />
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="time"
              aria-label="Optional reminder time for new slot"
              value={quickReminder}
              onChange={(e) => setQuickReminder(e.target.value)}
              className="rounded-lg border border-[var(--line)] bg-white px-2.5 py-2 text-xs tabular-nums text-[var(--ink)]"
            />
            <button
              type="submit"
              disabled={!quickChore.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add slot</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
