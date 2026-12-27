import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Globe,
  HeartPulse,
  ListChecks,
  MessageSquare,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type {
  AppState,
  ChatAction,
  ChatMessage,
  NavTab,
  PersonaId,
  RoutineTask,
  WeightUnit,
} from './types';
import { LANGUAGES, getLanguage, getUiStrings } from './data/languages';
import { pickUniqueCompliment } from './lib/compliments';
import { playBrightChime, playCalmBowl, playReminderTone } from './lib/sound';
import {
  calculateStreak,
  createInitialState,
  formatTime12h,
  getTodayKey,
  loadState,
  normalizeWeight,
  saveState,
} from './lib/storage';
import { RoutineView } from './components/RoutineView';
import { CalendarView } from './components/CalendarView';
import { MeditationView } from './components/MeditationView';
import { WellnessView } from './components/WellnessView';
import { CompanionPanel } from './components/CompanionPanel';

interface CelebrationState {
  taskTitle: string;
  compliment: string;
  nextTask: RoutineTask | null;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<NavTab>('routine');
  const [chatLoading, setChatLoading] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);
  const [routineNote, setRoutineNote] = useState<string | null>(null);
  const [wellnessCompliment, setWellnessCompliment] = useState<string | null>(null);
  const [activeAlarm, setActiveAlarm] = useState<{
    taskId: string;
    title: string;
    time: string;
  } | null>(null);

  const today = getTodayKey();
  const language = useMemo(() => getLanguage(state.languageCode), [state.languageCode]);
  const ui = useMemo(() => getUiStrings(state.languageCode), [state.languageCode]);

  // Persist locally on changes
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Sync today's history snapshot when tasks change
  const todayCompleted = useMemo(
    () => state.tasks.filter((t) => t.completedDates.includes(today)).length,
    [state.tasks, today]
  );
  const todayTotal = state.tasks.length;

  useEffect(() => {
    setState((prev) => {
      const existing = prev.dayHistory[today];
      if (
        existing &&
        existing.completedCount === todayCompleted &&
        existing.totalCount === todayTotal
      ) {
        return prev;
      }
      return {
        ...prev,
        dayHistory: {
          ...prev.dayHistory,
          [today]: {
            date: today,
            completedCount: todayCompleted,
            totalCount: todayTotal,
          },
        },
      };
    });
  }, [todayCompleted, todayTotal, today]);

  const { current: currentStreak } = useMemo(
    () => calculateStreak(state.dayHistory),
    [state.dayHistory]
  );

  // Live in-browser alarm/reminder watcher
  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const todayKey = getTodayKey(now);

      const due = state.tasks.find((t) => {
        if (!t.reminderTime || t.reminderTime !== hhmm) return false;
        if (t.completedDates.includes(todayKey)) return false;
        const stamp = `${todayKey}|${t.id}|${hhmm}`;
        return !state.firedReminders.includes(stamp);
      });

      if (due) {
        const stamp = `${todayKey}|${due.id}|${hhmm}`;
        setActiveAlarm({ taskId: due.id, title: due.title, time: hhmm });
        if (state.soundEnabled) playReminderTone();
        setState((prev) => ({
          ...prev,
          firedReminders: [...prev.firedReminders.slice(-50), stamp],
        }));
      }
    };

    const interval = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(interval);
  }, [state.tasks, state.firedReminders, state.soundEnabled]);

  const flashNote = useCallback((note: string) => {
    setRoutineNote(note);
    window.setTimeout(() => {
      setRoutineNote((cur) => (cur === note ? null : cur));
    }, 5500);
  }, []);

  // Task operations
  const handleAddTask = useCallback(
    (title: string, position1Based: number, reminderTime: string | null) => {
      setState((prev) => {
        const sorted = [...prev.tasks].sort((a, b) => a.order - b.order);
        const clampedIndex = Math.max(0, Math.min(position1Based - 1, sorted.length));
        const newTask: RoutineTask = {
          id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          order: clampedIndex,
          reminderTime,
          completedDates: [],
          createdAt: new Date().toISOString(),
        };
        sorted.splice(clampedIndex, 0, newTask);
        const reordered = sorted.map((t, i) => ({ ...t, order: i }));
        return { ...prev, tasks: reordered };
      });
      const reminderText = reminderTime ? ` with reminder at ${formatTime12h(reminderTime)}` : '';
      flashNote(`Added "${title}" at position ${Math.max(1, position1Based)}${reminderText}.`);
    },
    [flashNote]
  );

  const handleToggleTask = useCallback(
    (taskId: string) => {
      let celebData: CelebrationState | null = null;
      setState((prev) => {
        const sorted = [...prev.tasks].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((t) => t.id === taskId);
        if (idx === -1) return prev;
        const target = sorted[idx];
        const wasDone = target.completedDates.includes(today);
        const updatedDates = wasDone
          ? target.completedDates.filter((d) => d !== today)
          : [...target.completedDates, today];
        sorted[idx] = { ...target, completedDates: updatedDates };

        let usedCompliments = prev.usedCompliments;
        if (!wasDone) {
          const compliment = pickUniqueCompliment(usedCompliments, prev.languageCode, 'task');
          usedCompliments = [...usedCompliments.slice(-20), compliment];
          const nextTask = sorted.find((t) => !t.completedDates.includes(today)) ?? null;
          celebData = { taskTitle: target.title, compliment, nextTask };
        }
        return { ...prev, tasks: sorted, usedCompliments };
      });

      if (celebData) {
        if (state.soundEnabled) playBrightChime();
        setCelebration(celebData);
        setActiveAlarm((cur) => (cur?.taskId === taskId ? null : cur));
      }
    },
    [today, state.soundEnabled]
  );

  const handleDeleteTask = useCallback((taskId: string) => {
    setState((prev) => {
      const remaining = prev.tasks
        .filter((t) => t.id !== taskId)
        .sort((a, b) => a.order - b.order)
        .map((t, i) => ({ ...t, order: i }));
      return { ...prev, tasks: remaining };
    });
  }, []);

  const handleMoveTask = useCallback(
    (taskId: string, newIndex: number) => {
      setState((prev) => {
        const sorted = [...prev.tasks].sort((a, b) => a.order - b.order);
        const fromIdx = sorted.findIndex((t) => t.id === taskId);
        if (fromIdx === -1) return prev;
        const clamped = Math.max(0, Math.min(newIndex, sorted.length - 1));
        const [moved] = sorted.splice(fromIdx, 1);
        sorted.splice(clamped, 0, moved);
        const reordered = sorted.map((t, i) => ({ ...t, order: i }));
        flashNote(`Moved "${moved.title}" to position ${clamped + 1}.`);
        return { ...prev, tasks: reordered };
      });
    },
    [flashNote]
  );

  const handleUpdateReminder = useCallback(
    (taskId: string, reminderTime: string | null) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, reminderTime } : t)),
      }));
      flashNote(
        reminderTime
          ? `Reminder set for ${formatTime12h(reminderTime)}.`
          : 'Reminder cleared.'
      );
    },
    [flashNote]
  );

  // Wellness operations
  const handleAddWeight = useCallback(
    (weight: number, date: string, note: string) => {
      let compliment = '';
      setState((prev) => {
        compliment = pickUniqueCompliment(prev.usedCompliments, prev.languageCode, 'wellness');
        const entry = {
          id: `w-${Date.now()}`,
          date,
          weight: Number(weight.toFixed(1)),
          unit: prev.weightUnit,
          note,
        };
        return {
          ...prev,
          weights: [...prev.weights, entry],
          usedCompliments: [...prev.usedCompliments.slice(-20), compliment],
        };
      });
      if (state.soundEnabled) playBrightChime();
      setWellnessCompliment(compliment);
    },
    [state.soundEnabled]
  );

  const handleDeleteWeight = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      weights: prev.weights.filter((w) => w.id !== id),
    }));
  }, []);

  const handleChangeUnit = useCallback((unit: WeightUnit) => {
    setState((prev) => {
      if (prev.weightUnit === unit) return prev;
      const convertedGoal = prev.goalWeight
        ? normalizeWeight(prev.goalWeight, prev.weightUnit, unit)
        : null;
      return { ...prev, weightUnit: unit, goalWeight: convertedGoal };
    });
  }, []);

  const handleToggleHabit = useCallback(
    (habitId: string) => {
      setState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== habitId) return h;
          const done = h.completedDates.includes(today);
          return {
            ...h,
            completedDates: done
              ? h.completedDates.filter((d) => d !== today)
              : [...h.completedDates, today],
          };
        }),
      }));
    },
    [today]
  );

  const handleSwitchPersona = useCallback(
    (persona: PersonaId) => {
      setState((prev) => ({ ...prev, activePersona: persona }));
      if (persona === 'haritha') {
        setActiveTab('meditation');
        if (state.soundEnabled) playCalmBowl();
      } else if (activeTab === 'meditation') {
        setActiveTab('routine');
      }
    },
    [activeTab, state.soundEnabled]
  );

  const handleLanguageChange = useCallback((code: string) => {
    const lang = getLanguage(code);
    setState((prev) => ({
      ...prev,
      languageCode: lang.code,
    }));
    flashNote(`Switched language to ${lang.name} (${lang.native}).`);
  }, [flashNote]);

  // Execute structured actions returned by Gemini
  const applyAiAction = useCallback(
    (action: ChatAction | undefined): string | undefined => {
      if (!action || action.type === 'none') return undefined;

      if (action.type === 'add_task' && action.title?.trim()) {
        const pos =
          typeof action.position === 'number' && action.position > 0
            ? action.position
            : state.tasks.length + 1;
        const reminder =
          action.reminderTime && /^\d{2}:\d{2}$/.test(action.reminderTime)
            ? action.reminderTime
            : null;
        handleAddTask(action.title.trim(), pos, reminder);
        return `Added task #${pos}`;
      }

      if (action.type === 'complete_task' && action.taskQuery) {
        const q = action.taskQuery.toLowerCase();
        const match = state.tasks.find((t) => t.title.toLowerCase().includes(q));
        if (match && !match.completedDates.includes(today)) {
          handleToggleTask(match.id);
          return `Marked "${match.title}" done`;
        }
      }

      if (
        action.type === 'set_reminder' &&
        action.taskQuery &&
        action.reminderTime &&
        /^\d{2}:\d{2}$/.test(action.reminderTime)
      ) {
        const q = action.taskQuery.toLowerCase();
        const match = state.tasks.find((t) => t.title.toLowerCase().includes(q));
        if (match) {
          handleUpdateReminder(match.id, action.reminderTime);
          return `Alarm ${formatTime12h(action.reminderTime)}`;
        }
      }

      if (action.type === 'switch_mode' && (action.mode === 'haritha' || action.mode === 'iaspfty')) {
        handleSwitchPersona(action.mode);
        return action.mode === 'haritha' ? 'Switched to Haritha' : 'Switched to Iaspfty';
      }

      if (action.type === 'log_weight' && typeof action.weight === 'number' && action.weight > 20) {
        handleAddWeight(action.weight, today, action.note || 'Logged via companion');
        return `Logged ${action.weight} ${state.weightUnit}`;
      }

      if (action.type === 'set_language' && action.languageCode) {
        const found = LANGUAGES.find(
          (l) => l.code.toLowerCase() === action.languageCode?.toLowerCase()
        );
        if (found) {
          handleLanguageChange(found.code);
          return `Language: ${found.name}`;
        }
      }

      return undefined;
    },
    [
      state.tasks,
      state.weightUnit,
      today,
      handleAddTask,
      handleToggleTask,
      handleUpdateReminder,
      handleSwitchPersona,
      handleAddWeight,
      handleLanguageChange,
    ]
  );

  // Server-side Gemini conversation
  const handleSendMessage = useCallback(
    async (text: string, overridePersona?: PersonaId) => {
      const targetPersona = overridePersona ?? state.activePersona;
      if (overridePersona && overridePersona !== state.activePersona) {
        setState((prev) => ({ ...prev, activePersona: overridePersona }));
      }
      setMobileChatOpen(true);

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        persona: targetPersona,
        text,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsg],
      }));
      setChatLoading(true);

      try {
        const historyPayload = state.messages
          .filter((m) => !m.isError)
          .slice(-8)
          .map((m) => ({
            role: m.role,
            text:
              m.role === 'user'
                ? m.text || ''
                : [m.summary, m.mainResponse, m.followUpQuestion].filter(Boolean).join(' '),
          }));

        const resp = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            persona: targetPersona,
            languageCode: language.code,
            languageName: language.name,
            languageNative: language.native,
            history: historyPayload,
            tasks: [...state.tasks]
              .sort((a, b) => a.order - b.order)
              .map((t) => ({
                id: t.id,
                title: t.title,
                order: t.order,
                reminderTime: t.reminderTime,
                completed: t.completedDates.includes(today),
              })),
            streak: currentStreak,
            todayCompleted,
            todayTotal,
            recentWeights: state.weights.slice(-5).map((w) => ({
              date: w.date,
              weight: w.weight,
              unit: w.unit,
            })),
            weightUnit: state.weightUnit,
            usedCompliments: state.usedCompliments,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Could not reach companion.');
        }

        const actionNotice = applyAiAction(data.action);
        const replyPersona: PersonaId = data.persona === 'haritha' ? 'haritha' : 'iaspfty';

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          persona: replyPersona,
          summary: data.summary,
          mainResponse: data.mainResponse,
          enhancements: Array.isArray(data.enhancements) ? data.enhancements : [],
          followUpQuestion: data.followUpQuestion,
          actionNotice,
          createdAt: new Date().toISOString(),
        };

        setState((prev) => ({
          ...prev,
          activePersona: replyPersona,
          messages: [...prev.messages, assistantMsg],
        }));

        if (replyPersona === 'haritha' && data.action?.type === 'switch_mode') {
          setActiveTab('meditation');
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Unable to send message right now.';
        const errMsg: ChatMessage = {
          id: `err-${Date.now()}`,
          role: 'assistant',
          persona: targetPersona,
          mainResponse: message,
          isError: true,
          createdAt: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, errMsg],
        }));
      } finally {
        setChatLoading(false);
      }
    },
    [
      state.activePersona,
      state.messages,
      state.tasks,
      state.weights,
      state.weightUnit,
      state.usedCompliments,
      language,
      today,
      currentStreak,
      todayCompleted,
      todayTotal,
      applyAiAction,
    ]
  );

  const handleResetAll = () => {
    const fresh = createInitialState();
    setState(fresh);
    setCelebration(null);
    setWellnessCompliment(null);
    setActiveAlarm(null);
    flashNote('Routine reset to starter examples.');
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof ListChecks }> = [
    { id: 'routine', label: ui.navRoutine, icon: ListChecks },
    { id: 'calendar', label: ui.navCalendar, icon: Calendar },
    { id: 'meditation', label: ui.navMeditation, icon: Wind },
    { id: 'wellness', label: ui.navWellness, icon: HeartPulse },
  ];

  const isHarithaMode = state.activePersona === 'haritha' || activeTab === 'meditation';

  return (
    <div
      className={`min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)] transition-colors duration-300 ${
        isHarithaMode ? 'mode-haritha' : ''
      }`}
    >
      {/* Top Bar Contract: Brand wordmark — Single-line nav — Primary controls */}
      <header className="sticky top-0 z-30 h-16 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('routine');
          }}
          className="font-display text-xl font-bold tracking-tight text-[var(--ink)] whitespace-nowrap shrink-0"
        >
          Roubuddy
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'meditation') {
                    setState((prev) => ({ ...prev, activePersona: 'haritha' }));
                  } else if (item.id === 'routine' && state.activePersona === 'haritha') {
                    setState((prev) => ({ ...prev, activePersona: 'iaspfty' }));
                  }
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] text-[var(--ink)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Language selector (40 languages, Indian favorites pinned) */}
          <label className="relative inline-flex items-center">
            <Globe className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 pointer-events-none" />
            <select
              aria-label={ui.languageLabel}
              value={state.languageCode}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] pl-7 pr-2.5 py-1.5 text-xs font-medium text-[var(--ink)] max-w-[140px] cursor-pointer"
            >
              <optgroup label="Featured">
                {LANGUAGES.filter((l) => l.pinned).map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native})
                  </option>
                ))}
              </optgroup>
              <optgroup label="All global languages">
                {LANGUAGES.filter((l) => !l.pinned).map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.native})
                  </option>
                ))}
              </optgroup>
            </select>
          </label>

          <button
            type="button"
            title={state.soundEnabled ? 'Mute gentle chimes' : 'Enable gentle chimes'}
            aria-label={state.soundEnabled ? 'Mute chimes' : 'Enable chimes'}
            onClick={() =>
              setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            {state.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileChatOpen(true)}
            className="inline-flex xl:hidden items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{state.activePersona === 'haritha' ? 'Haritha' : 'Iaspfty'}</span>
          </button>
        </div>
      </header>

      {/* Non-blocking scheduled reminder banner */}
      {activeAlarm && (
        <div
          role="alert"
          className="bg-[#131b2e] text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 text-sm min-w-0">
            <Bell className="w-4 h-4 text-[#fbbf24] shrink-0" />
            <span className="truncate">
              Reminder ({formatTime12h(activeAlarm.time)}):{' '}
              <strong className="font-semibold">{activeAlarm.title}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleToggleTask(activeAlarm.taskId);
                setActiveAlarm(null);
              }}
              className="rounded-md bg-[#2563eb] px-3 py-1 text-xs font-medium text-white hover:bg-[#1d4ed8] cursor-pointer whitespace-nowrap"
            >
              Mark done
            </button>
            <button
              type="button"
              onClick={() => setActiveAlarm(null)}
              aria-label="Dismiss reminder"
              className="rounded-md p-1 text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Workspace Body: Main scrollable view + Docked Right AI Panel */}
      <div className="flex-1 flex min-h-0">
        <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 lg:px-10 py-8 pb-24 md:pb-12">
          <div className="mx-auto max-w-4xl">
            {activeTab === 'routine' && (
              <RoutineView
                tasks={state.tasks}
                streak={currentStreak}
                ui={ui}
                lastCelebration={celebration}
                routineConfirmedNote={routineNote}
                onAddTask={handleAddTask}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
                onMoveTask={handleMoveTask}
                onUpdateReminder={handleUpdateReminder}
                onDismissCelebration={() => setCelebration(null)}
                onAskIaspfty={(prompt) => handleSendMessage(prompt, 'iaspfty')}
                onSwitchToMeditation={() => handleSwitchPersona('haritha')}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                dayHistory={state.dayHistory}
                todayCompleted={todayCompleted}
                todayTotal={todayTotal}
                ui={ui}
                onAskIaspfty={(prompt) => handleSendMessage(prompt, 'iaspfty')}
              />
            )}

            {activeTab === 'meditation' && (
              <MeditationView
                ui={ui}
                soundEnabled={state.soundEnabled}
                onAskHaritha={(prompt) => handleSendMessage(prompt, 'haritha')}
                onReturnToRoutine={() => {
                  handleSwitchPersona('iaspfty');
                  setActiveTab('routine');
                }}
              />
            )}

            {activeTab === 'wellness' && (
              <WellnessView
                weights={state.weights}
                habits={state.habits}
                weightUnit={state.weightUnit}
                goalWeight={state.goalWeight}
                ui={ui}
                lastCompliment={wellnessCompliment}
                onAddWeight={handleAddWeight}
                onDeleteWeight={handleDeleteWeight}
                onChangeUnit={handleChangeUnit}
                onSetGoalWeight={(g) =>
                  setState((prev) => ({ ...prev, goalWeight: g }))
                }
                onToggleHabit={handleToggleHabit}
                onAskIaspfty={(prompt) => handleSendMessage(prompt, 'iaspfty')}
              />
            )}

            {/* Quiet footer */}
            <footer className="mt-14 pt-6 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
              <span>Roubuddy · Stored privately on this device only. No medical advice.</span>
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset starter data</span>
              </button>
            </footer>
          </div>
        </main>

        {/* Desktop docked companion panel */}
        <div className="hidden xl:block w-[400px] shrink-0 h-[calc(100vh-4rem)] sticky top-16">
          <CompanionPanel
            activePersona={state.activePersona}
            messages={state.messages}
            loading={chatLoading}
            language={language}
            ui={ui}
            onSwitchPersona={handleSwitchPersona}
            onSendMessage={(text) => handleSendMessage(text)}
          />
        </div>
      </div>

      {/* Mobile / Tablet Companion Slide-over */}
      {mobileChatOpen && (
        <div className="fixed inset-0 z-50 flex justify-end xl:hidden">
          <div
            className="absolute inset-0 bg-[#131b2e]/30 backdrop-blur-[1px]"
            onClick={() => setMobileChatOpen(false)}
          />
          <div className="relative z-10 h-full w-full max-w-md shadow-xl">
            <CompanionPanel
              activePersona={state.activePersona}
              messages={state.messages}
              loading={chatLoading}
              language={language}
              ui={ui}
              onSwitchPersona={handleSwitchPersona}
              onSendMessage={(text) => handleSendMessage(text)}
              onCloseMobile={() => setMobileChatOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--surface)] grid grid-cols-4 h-16"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (item.id === 'meditation') {
                  setState((prev) => ({ ...prev, activePersona: 'haritha' }));
                }
              }}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
