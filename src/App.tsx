import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bluetooth,
  Calendar,
  Droplets,
  Footprints,
  Globe,
  HeartPulse,
  ListChecks,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Utensils,
  Volume2,
  VolumeX,
  WifiOff,
  Wind,
  X,
} from 'lucide-react';
import type {
  ActivityKind,
  ActivitySettings,
  AppState,
  ChatAction,
  ChatMessage,
  DietSettings,
  HydrationSittingSettings,
  MealKind,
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
  emptyDailyActivity,
  estimateCaloriesFromSteps,
  estimateSessionMetrics,
  formatTime12h,
  getTodayKey,
  loadState,
  normalizeWeight,
  saveState,
  stepsToDistanceKm,
} from './lib/storage';
import { RoutineView } from './components/RoutineView';
import { CalendarView } from './components/CalendarView';
import { ActivityView } from './components/ActivityView';
import { YogaView } from './components/YogaView';
import { HydrationSittingView } from './components/HydrationSittingView';
import { DietView } from './components/DietView';
import { MeditationView } from './components/MeditationView';
import { WellnessView } from './components/WellnessView';
import { CompanionPanel } from './components/CompanionPanel';
import { ConnectModal } from './components/ConnectModal';
import { ShareButton } from './components/ShareButton';
import { useOfflineAndInstall } from './hooks/useOfflineAndInstall';
import { useBluetoothDevices } from './hooks/useBluetoothDevices';
import {
  HOOPONOPONO_CREDIT,
  HOOPONOPONO_MESSAGE,
  HOOPONOPONO_NOTE,
} from './lib/hooponopono';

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
  const [activityCompliment, setActivityCompliment] = useState<string | null>(null);
  const [activeAlarm, setActiveAlarm] = useState<{
    taskId: string;
    title: string;
    time: string;
  } | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [hydrationCountdownSec, setHydrationCountdownSec] = useState(
    () => (state.hydrationSitting.hydrationIntervalMin || 60) * 60
  );
  const [sittingCountdownSec, setSittingCountdownSec] = useState(
    () => (state.hydrationSitting.sittingIntervalMin || 45) * 60
  );
  const [wellnessAlert, setWellnessAlert] = useState<'hydration' | 'sitting' | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectInitialTab, setConnectInitialTab] = useState<'devices' | 'offline'>('devices');
  const [hooponoponoPulse, setHooponoponoPulse] = useState(0);

  const offlineInstall = useOfflineAndInstall();
  const bluetooth = useBluetoothDevices();

  const triggerHooponopono = useCallback(() => {
    setHooponoponoPulse((n) => n + 1);
  }, []);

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

  const todayActivity = useMemo(
    () => state.activityHistory[today] ?? emptyDailyActivity(today),
    [state.activityHistory, today]
  );

  const referenceWeightKg = useMemo(() => {
    const latest = [...state.weights].sort((a, b) => a.date.localeCompare(b.date)).pop();
    if (!latest) return 70;
    return normalizeWeight(latest.weight, latest.unit, 'kg');
  }, [state.weights]);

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

  // Listen for Google Maps Demo Key quota exceeded event
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const triggerWellnessAlert = useCallback(
    (kind: 'hydration' | 'sitting') => {
      setWellnessAlert(kind);
      if (state.soundEnabled) playReminderTone();
      if (
        state.hydrationSitting.browserNotificationsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(
            kind === 'hydration' ? 'Roubuddy · Sip some water' : 'Roubuddy · Time to stand & stretch',
            {
              body:
                kind === 'hydration'
                  ? 'A refreshing cup of water helps keep your focus bright!'
                  : 'Stand up, roll your shoulders, and take a 60-second stretch break.',
            }
          );
        } catch {
          // Ignore notification dispatch issues
        }
      }
    },
    [state.soundEnabled, state.hydrationSitting.browserNotificationsEnabled]
  );

  // Global Hydration & Sitting break countdown timers
  useEffect(() => {
    if (!state.hydrationSitting.hydrationAlertEnabled && !state.hydrationSitting.sittingAlertEnabled) {
      return;
    }
    const tick = window.setInterval(() => {
      if (state.hydrationSitting.hydrationAlertEnabled) {
        setHydrationCountdownSec((prev) => {
          if (prev <= 1) {
            triggerWellnessAlert('hydration');
            return Math.max(60, state.hydrationSitting.hydrationIntervalMin * 60);
          }
          return prev - 1;
        });
      }
      if (state.hydrationSitting.sittingAlertEnabled) {
        setSittingCountdownSec((prev) => {
          if (prev <= 1) {
            triggerWellnessAlert('sitting');
            return Math.max(60, state.hydrationSitting.sittingIntervalMin * 60);
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(tick);
  }, [
    state.hydrationSitting.hydrationAlertEnabled,
    state.hydrationSitting.hydrationIntervalMin,
    state.hydrationSitting.sittingAlertEnabled,
    state.hydrationSitting.sittingIntervalMin,
    triggerWellnessAlert,
  ]);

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

  // Activity, steps, distance, calories & hydration operations
  const handleAddSteps = useCallback(
    (steps: number, customDistanceKm?: number, customMinutes?: number) => {
      const safeSteps = Math.max(0, Math.round(steps));
      if (safeSteps === 0 && (!customDistanceKm || customDistanceKm <= 0)) return;
      let hitGoalCompliment: string | null = null;
      setState((prev) => {
        const cur = prev.activityHistory[today] ?? emptyDailyActivity(today);
        const addedDist =
          typeof customDistanceKm === 'number' && customDistanceKm > 0
            ? customDistanceKm
            : stepsToDistanceKm(safeSteps, prev.activitySettings.strideCm);
        const addedKcal = estimateCaloriesFromSteps(safeSteps, referenceWeightKg);
        const addedMins =
          typeof customMinutes === 'number' && customMinutes > 0
            ? customMinutes
            : Math.max(1, Math.round(safeSteps / 105));
        const nextSteps = cur.steps + safeSteps;

        let usedCompliments = prev.usedCompliments;
        if (cur.steps < prev.activitySettings.stepGoal && nextSteps >= prev.activitySettings.stepGoal) {
          hitGoalCompliment = pickUniqueCompliment(usedCompliments, prev.languageCode, 'activity');
          usedCompliments = [...usedCompliments.slice(-20), hitGoalCompliment];
        } else if (safeSteps >= 1000) {
          hitGoalCompliment = pickUniqueCompliment(usedCompliments, prev.languageCode, 'activity');
          usedCompliments = [...usedCompliments.slice(-20), hitGoalCompliment];
        }

        return {
          ...prev,
          usedCompliments,
          activityHistory: {
            ...prev.activityHistory,
            [today]: {
              ...cur,
              steps: nextSteps,
              distanceKm: Number((cur.distanceKm + addedDist).toFixed(2)),
              caloriesBurned: cur.caloriesBurned + addedKcal,
              activeMinutes: cur.activeMinutes + addedMins,
            },
          },
        };
      });
      if (hitGoalCompliment) {
        if (state.soundEnabled) playBrightChime();
        setActivityCompliment(hitGoalCompliment);
      }
    },
    [today, referenceWeightKg, state.soundEnabled]
  );

  const handleLogSession = useCallback(
    (entry: { kind: ActivityKind; activeMinutes: number; distanceKm?: number; note: string }) => {
      let compliment = '';
      setState((prev) => {
        const metrics = estimateSessionMetrics(
          entry.kind,
          entry.activeMinutes,
          referenceWeightKg,
          prev.activitySettings.strideCm,
          entry.distanceKm
        );
        const cur = prev.activityHistory[today] ?? emptyDailyActivity(today);
        const log = {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: today,
          kind: entry.kind,
          steps: metrics.steps,
          distanceKm: metrics.distanceKm,
          caloriesBurned: metrics.caloriesBurned,
          activeMinutes: entry.activeMinutes,
          note: entry.note,
          createdAt: new Date().toISOString(),
        };
        compliment = pickUniqueCompliment(prev.usedCompliments, prev.languageCode, 'activity');
        return {
          ...prev,
          usedCompliments: [...prev.usedCompliments.slice(-20), compliment],
          activityLogs: [log, ...prev.activityLogs],
          activityHistory: {
            ...prev.activityHistory,
            [today]: {
              ...cur,
              steps: cur.steps + metrics.steps,
              distanceKm: Number((cur.distanceKm + metrics.distanceKm).toFixed(2)),
              caloriesBurned: cur.caloriesBurned + metrics.caloriesBurned,
              activeMinutes: cur.activeMinutes + entry.activeMinutes,
            },
          },
        };
      });
      if (state.soundEnabled) playBrightChime();
      setActivityCompliment(compliment);
    },
    [today, referenceWeightKg, state.soundEnabled]
  );

  const handleDeleteSession = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.activityLogs.find((l) => l.id === id);
      if (!target) return prev;
      const cur = prev.activityHistory[target.date] ?? emptyDailyActivity(target.date);
      return {
        ...prev,
        activityLogs: prev.activityLogs.filter((l) => l.id !== id),
        activityHistory: {
          ...prev.activityHistory,
          [target.date]: {
            ...cur,
            steps: Math.max(0, cur.steps - target.steps),
            distanceKm: Math.max(0, Number((cur.distanceKm - target.distanceKm).toFixed(2))),
            caloriesBurned: Math.max(0, cur.caloriesBurned - target.caloriesBurned),
            activeMinutes: Math.max(0, cur.activeMinutes - target.activeMinutes),
          },
        },
      };
    });
  }, []);

  const handleAddMeal = useCallback(
    (
      title: string,
      mealKind: MealKind,
      calories: number,
      macros?: { proteinG?: number; carbsG?: number; fatG?: number }
    ) => {
      setState((prev) => ({
        ...prev,
        mealLogs: [
          {
            id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            date: today,
            title,
            mealKind,
            calories: Math.max(1, Math.round(calories)),
            proteinG: macros?.proteinG,
            carbsG: macros?.carbsG,
            fatG: macros?.fatG,
            createdAt: new Date().toISOString(),
          },
          ...prev.mealLogs,
        ],
      }));
    },
    [today]
  );

  const handleDeleteMeal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      mealLogs: prev.mealLogs.filter((m) => m.id !== id),
    }));
  }, []);

  const handleUpdateWater = useCallback(
    (delta: number) => {
      setState((prev) => {
        const cur = prev.activityHistory[today] ?? emptyDailyActivity(today);
        const nextCups = Math.max(0, Math.min(30, cur.waterCups + delta));
        return {
          ...prev,
          activityHistory: {
            ...prev.activityHistory,
            [today]: { ...cur, waterCups: nextCups },
          },
        };
      });
    },
    [today]
  );

  const handleUpdateActivitySettings = useCallback((partial: Partial<ActivitySettings>) => {
    setState((prev) => ({
      ...prev,
      activitySettings: { ...prev.activitySettings, ...partial },
    }));
  }, []);

  const handleUpdateHydrationSitting = useCallback(
    (partial: Partial<HydrationSittingSettings>) => {
      setState((prev) => ({
        ...prev,
        hydrationSitting: { ...prev.hydrationSitting, ...partial },
      }));
      if (typeof partial.hydrationIntervalMin === 'number') {
        setHydrationCountdownSec(Math.max(60, partial.hydrationIntervalMin * 60));
      }
      if (typeof partial.sittingIntervalMin === 'number') {
        setSittingCountdownSec(Math.max(60, partial.sittingIntervalMin * 60));
      }
    },
    []
  );

  const handleLogStandBreak = useCallback(() => {
    setState((prev) => {
      const sameDay = prev.hydrationSitting.standBreaksDate === today;
      const nextCount = (sameDay ? prev.hydrationSitting.standBreaksCount : 0) + 1;
      return {
        ...prev,
        hydrationSitting: {
          ...prev.hydrationSitting,
          standBreaksDate: today,
          standBreaksCount: nextCount,
        },
      };
    });
    setSittingCountdownSec(Math.max(60, state.hydrationSitting.sittingIntervalMin * 60));
    setWellnessAlert((cur) => (cur === 'sitting' ? null : cur));
    if (state.soundEnabled) playBrightChime();
    flashNote('Great stretch break! Sitting timer reset.');
  }, [today, state.hydrationSitting.sittingIntervalMin, state.soundEnabled, flashNote]);

  const handleUpdateDietSettings = useCallback((partial: Partial<DietSettings>) => {
    setState((prev) => ({
      ...prev,
      dietSettings: { ...prev.dietSettings, ...partial },
    }));
  }, []);

  const handleToggleDietRule = useCallback(
    (ruleId: string) => {
      setState((prev) => ({
        ...prev,
        dietRules: prev.dietRules.map((r) => {
          if (r.id !== ruleId) return r;
          const done = r.checkedDates.includes(today);
          return {
            ...r,
            checkedDates: done
              ? r.checkedDates.filter((d) => d !== today)
              : [...r.checkedDates, today],
          };
        }),
      }));
    },
    [today]
  );

  const handleAddDietRule = useCallback((title: string, note: string) => {
    setState((prev) => ({
      ...prev,
      dietRules: [
        ...prev.dietRules,
        {
          id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          note,
          checkedDates: [],
        },
      ],
    }));
  }, []);

  const handleDeleteDietRule = useCallback((ruleId: string) => {
    setState((prev) => ({
      ...prev,
      dietRules: prev.dietRules.filter((r) => r.id !== ruleId),
    }));
  }, []);

  const handleSwitchPersona = useCallback(
    (persona: PersonaId) => {
      setState((prev) => ({ ...prev, activePersona: persona }));
      triggerHooponopono();
      if (persona === 'haritha') {
        setActiveTab('meditation');
        if (state.soundEnabled) playCalmBowl();
      } else if (persona === 'yobuddy') {
        setActiveTab('yoga');
        if (state.soundEnabled) playCalmBowl();
      } else if (activeTab === 'meditation' || activeTab === 'yoga') {
        setActiveTab('routine');
      }
    },
    [activeTab, state.soundEnabled, triggerHooponopono]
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

      if (
        action.type === 'switch_mode' &&
        (action.mode === 'haritha' || action.mode === 'iaspfty' || action.mode === 'yobuddy')
      ) {
        handleSwitchPersona(action.mode);
        return action.mode === 'haritha'
          ? 'Switched to Haritha'
          : action.mode === 'yobuddy'
          ? 'Switched to Yobuddy'
          : 'Switched to Iaspfty';
      }

      if (action.type === 'log_weight' && typeof action.weight === 'number' && action.weight > 20) {
        handleAddWeight(action.weight, today, action.note || 'Logged via companion');
        return `Logged ${action.weight} ${state.weightUnit}`;
      }

      if (action.type === 'log_steps' && typeof action.steps === 'number' && action.steps > 0) {
        handleAddSteps(action.steps, action.distanceKm, action.activeMinutes);
        return `Added ${Math.round(action.steps).toLocaleString()} steps`;
      }

      if (action.type === 'log_activity' && typeof action.activeMinutes === 'number' && action.activeMinutes > 0) {
        const kind: ActivityKind = action.activityKind ?? 'walk';
        handleLogSession({
          kind,
          activeMinutes: Math.round(action.activeMinutes),
          distanceKm: action.distanceKm,
          note: action.note || 'Logged via companion',
        });
        return `Logged ${Math.round(action.activeMinutes)} min ${kind}`;
      }

      if (action.type === 'log_meal' && action.title && typeof action.calories === 'number' && action.calories > 0) {
        const mealKind: MealKind = action.mealKind ?? 'snack';
        handleAddMeal(action.title, mealKind, action.calories);
        return `Logged ${Math.round(action.calories)} kcal`;
      }

      if (action.type === 'log_water' && typeof action.waterCups === 'number' && action.waterCups > 0) {
        handleUpdateWater(Math.round(action.waterCups));
        setHydrationCountdownSec(Math.max(60, state.hydrationSitting.hydrationIntervalMin * 60));
        return `Added ${Math.round(action.waterCups)} cup(s) water`;
      }

      if (action.type === 'log_stand_break') {
        handleLogStandBreak();
        return 'Logged stand break';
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
      state.hydrationSitting.hydrationIntervalMin,
      today,
      handleAddTask,
      handleToggleTask,
      handleUpdateReminder,
      handleSwitchPersona,
      handleAddWeight,
      handleAddSteps,
      handleLogSession,
      handleAddMeal,
      handleUpdateWater,
      handleLogStandBreak,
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
      triggerHooponopono();
      setMobileChatOpen(true);

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        persona: targetPersona,
        text,
        createdAt: new Date().toISOString(),
      };

      if (!offlineInstall.isOnline) {
        const offlineMsg: ChatMessage = {
          id: `a-off-${Date.now()}`,
          role: 'assistant',
          persona: targetPersona,
          summary: `${HOOPONOPONO_CREDIT.replace(/^—\s*/, '')} (offline mode)`,
          mainResponse: `${HOOPONOPONO_MESSAGE}\n${HOOPONOPONO_CREDIT}\n\nYou are currently offline, so live AI replies are paused until you reconnect. All routines, timers, music, logs, and ${HOOPONOPONO_NOTE.toLowerCase()}`,
          enhancements: [],
          followUpQuestion: 'Take one slow breath while you stay offline — would you like to review your routine slots?',
          createdAt: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, userMsg, offlineMsg],
        }));
        return;
      }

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
            activitySnapshot: {
              steps: todayActivity.steps,
              stepGoal: state.activitySettings.stepGoal,
              distanceKm: todayActivity.distanceKm,
              distanceUnit: state.activitySettings.distanceUnit,
              caloriesBurned: todayActivity.caloriesBurned,
              caloriesIntake: state.mealLogs
                .filter((m) => m.date === today)
                .reduce((sum, m) => sum + m.calories, 0),
              waterCups: todayActivity.waterCups,
              activeMinutes: todayActivity.activeMinutes,
            },
            usedCompliments: state.usedCompliments,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Could not reach companion.');
        }

        const actionNotice = applyAiAction(data.action);
        const replyPersona: PersonaId =
          data.persona === 'haritha'
            ? 'haritha'
            : data.persona === 'yobuddy'
            ? 'yobuddy'
            : 'iaspfty';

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
        } else if (replyPersona === 'yobuddy' && data.action?.type === 'switch_mode') {
          setActiveTab('yoga');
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
      triggerHooponopono,
      offlineInstall.isOnline,
    ]
  );

  const handleResetAll = () => {
    const fresh = createInitialState();
    setState(fresh);
    setCelebration(null);
    setWellnessCompliment(null);
    setActivityCompliment(null);
    setActiveAlarm(null);
    flashNote('Routine reset to starter examples.');
  };

  const navItems: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof ListChecks }> = [
    { id: 'routine', label: ui.navRoutine, shortLabel: ui.navRoutine, icon: ListChecks },
    { id: 'calendar', label: ui.navCalendar, shortLabel: ui.navCalendar, icon: Calendar },
    { id: 'activity', label: ui.navActivity, shortLabel: ui.navActivity, icon: Footprints },
    { id: 'yoga', label: ui.navYoga, shortLabel: ui.navYoga, icon: Sparkles },
    { id: 'hydration', label: ui.navHydration, shortLabel: 'Hydrate', icon: Droplets },
    { id: 'diet', label: ui.navDiet, shortLabel: ui.navDiet, icon: Utensils },
    { id: 'meditation', label: ui.navMeditation, shortLabel: ui.navMeditation, icon: Wind },
    { id: 'wellness', label: ui.navWellness, shortLabel: ui.navWellness, icon: HeartPulse },
  ];

  const isHarithaMode = state.activePersona === 'haritha' || activeTab === 'meditation';
  const isYobuddyMode = !isHarithaMode && (state.activePersona === 'yobuddy' || activeTab === 'yoga');

  return (
    <div
      className={`min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)] transition-colors duration-300 ${
        isHarithaMode ? 'mode-haritha' : isYobuddyMode ? 'mode-yobuddy' : ''
      }`}
    >
      {/* Google Maps Demo Key Quota Banner */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Header: Row 1 Brand & controls, Row 2 Always-visible primary tabs */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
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

          <div className="flex items-center gap-2 shrink-0">
          {/* Devices & Offline Access button */}
          <button
            type="button"
            onClick={() => {
              setConnectInitialTab(offlineInstall.isOnline ? 'devices' : 'offline');
              setConnectOpen(true);
            }}
            title="Connect watch, Bluetooth devices, or manage offline access"
            aria-label="Devices and offline access"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer whitespace-nowrap"
          >
            {bluetooth.connectedDevice ? (
              <span className="h-2 w-2 rounded-full bg-[#059669] shrink-0" />
            ) : !offlineInstall.isOnline ? (
              <WifiOff className="w-3.5 h-3.5 text-[#d97706]" />
            ) : (
              <Bluetooth className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline tabular-nums">
              {bluetooth.connectedDevice?.heartRateBpm
                ? `${bluetooth.connectedDevice.heartRateBpm} bpm`
                : bluetooth.connectedDevice
                ? 'Connected'
                : !offlineInstall.isOnline
                ? 'Offline'
                : 'Devices'}
            </span>
          </button>

          {/* Share button */}
          <ShareButton
            todayCompleted={todayCompleted}
            todayTotal={todayTotal}
            streak={currentStreak}
            steps={todayActivity.steps}
            waterCups={todayActivity.waterCups}
            waterGoalCups={state.activitySettings.waterGoalCups}
            standBreaks={
              state.hydrationSitting.standBreaksDate === today
                ? state.hydrationSitting.standBreaksCount
                : 0
            }
          />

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
            onClick={() => {
              triggerHooponopono();
              setMobileChatOpen(true);
            }}
            className="inline-flex xl:hidden items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>
              {state.activePersona === 'haritha'
                ? 'Haritha'
                : state.activePersona === 'yobuddy'
                ? 'Yobuddy'
                : 'Iaspfty'}
            </span>
          </button>
          </div>
        </div>

        {/* Dedicated full-width tab strip so all 8 tabs stay visible on every screen size */}
        <nav
          aria-label="Primary navigation"
          className="border-t border-[var(--line)] bg-[var(--surface)] px-3 sm:px-6 py-1.5 flex flex-wrap md:flex-nowrap items-center gap-1 sm:gap-1.5 md:overflow-x-auto"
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
                    triggerHooponopono();
                  } else if (item.id === 'yoga') {
                    setState((prev) => ({ ...prev, activePersona: 'yobuddy' }));
                    triggerHooponopono();
                  } else if (
                    item.id === 'routine' &&
                    (state.activePersona === 'haritha' || state.activePersona === 'yobuddy')
                  ) {
                    setState((prev) => ({ ...prev, activePersona: 'iaspfty' }));
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Non-blocking offline indicator banner */}
      {!offlineInstall.isOnline && (
        <div
          role="status"
          className="bg-[#fffbeb] border-b border-[#fde68a] text-[#92400e] px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-medium">
              Offline mode — Routines, timers, music, diet logs, and Hoʻoponopono remain available on this device.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setConnectInitialTab('offline');
              setConnectOpen(true);
            }}
            className="underline font-semibold shrink-0 cursor-pointer"
          >
            Details
          </button>
        </div>
      )}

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

      {/* Non-blocking Hydration / Sitting Break Alert Banner */}
      {wellnessAlert && (
        <div
          role="alert"
          className={`px-4 sm:px-6 py-3 flex items-center justify-between gap-4 text-white ${
            wellnessAlert === 'hydration' ? 'bg-[#0369a1]' : 'bg-[#b45309]'
          }`}
        >
          <div className="flex items-center gap-3 text-sm min-w-0">
            <Droplets className="w-4 h-4 shrink-0" />
            <span className="truncate font-medium">
              {wellnessAlert === 'hydration'
                ? 'Hydration reminder: Pause and sip a fresh cup of water.'
                : 'Sitting alert: Time to stand up, roll your shoulders, and stretch for 60 seconds.'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (wellnessAlert === 'hydration') {
                  handleUpdateWater(1);
                  setHydrationCountdownSec(Math.max(60, state.hydrationSitting.hydrationIntervalMin * 60));
                } else {
                  handleLogStandBreak();
                }
                setWellnessAlert(null);
              }}
              className="rounded-md bg-white px-3 py-1 text-xs font-semibold text-[#131b2e] hover:bg-white/90 cursor-pointer whitespace-nowrap"
            >
              {wellnessAlert === 'hydration' ? 'Log 1 cup' : 'Done stretching'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (wellnessAlert === 'hydration') {
                  setHydrationCountdownSec(600);
                } else {
                  setSittingCountdownSec(600);
                }
                setWellnessAlert(null);
              }}
              className="rounded-md border border-white/40 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              Snooze 10m
            </button>
            <button
              type="button"
              onClick={() => setWellnessAlert(null)}
              aria-label="Dismiss alert"
              className="rounded-md p-1 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Workspace Body: Main scrollable view + Docked Right AI Panel */}
      <div className="flex-1 flex min-h-0">
        <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 lg:px-10 py-8 pb-12">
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

            {activeTab === 'activity' && (
              <ActivityView
                todayActivity={todayActivity}
                activityHistory={state.activityHistory}
                activityLogs={state.activityLogs}
                mealLogs={state.mealLogs}
                settings={state.activitySettings}
                referenceWeightKg={referenceWeightKg}
                languageCode={language.code}
                ui={ui}
                lastCompliment={activityCompliment}
                onAddSteps={handleAddSteps}
                onLogSession={handleLogSession}
                onDeleteSession={handleDeleteSession}
                onAddMeal={handleAddMeal}
                onDeleteMeal={handleDeleteMeal}
                onUpdateWater={handleUpdateWater}
                onUpdateSettings={handleUpdateActivitySettings}
                onAskIaspfty={(prompt) => handleSendMessage(prompt, 'iaspfty')}
                connectedDevice={bluetooth.connectedDevice}
                onOpenConnect={() => {
                  setConnectInitialTab('devices');
                  setConnectOpen(true);
                }}
              />
            )}

            {activeTab === 'yoga' && (
              <YogaView
                ui={ui}
                soundEnabled={state.soundEnabled}
                onLogYogaSession={(minutes, note) =>
                  handleLogSession({ kind: 'yoga', activeMinutes: minutes, note })
                }
                onAskYobuddy={(prompt) => handleSendMessage(prompt, 'yobuddy')}
              />
            )}

            {activeTab === 'hydration' && (
              <HydrationSittingView
                waterCups={todayActivity.waterCups}
                waterGoalCups={state.activitySettings.waterGoalCups}
                settings={state.hydrationSitting}
                hydrationCountdownSec={hydrationCountdownSec}
                sittingCountdownSec={sittingCountdownSec}
                ui={ui}
                onUpdateWater={handleUpdateWater}
                onUpdateWaterGoal={(goal) => handleUpdateActivitySettings({ waterGoalCups: goal })}
                onUpdateSettings={handleUpdateHydrationSitting}
                onLogStandBreak={handleLogStandBreak}
                onResetHydrationTimer={() =>
                  setHydrationCountdownSec(Math.max(60, state.hydrationSitting.hydrationIntervalMin * 60))
                }
                onResetSittingTimer={() =>
                  setSittingCountdownSec(Math.max(60, state.hydrationSitting.sittingIntervalMin * 60))
                }
                onTestAlert={triggerWellnessAlert}
              />
            )}

            {activeTab === 'diet' && (
              <DietView
                mealLogs={state.mealLogs}
                calorieIntakeGoal={state.activitySettings.calorieIntakeGoal}
                caloriesBurnedToday={todayActivity.caloriesBurned}
                dietRules={state.dietRules}
                dietSettings={state.dietSettings}
                ui={ui}
                onAddMeal={handleAddMeal}
                onDeleteMeal={handleDeleteMeal}
                onUpdateCalorieGoal={(goal) =>
                  handleUpdateActivitySettings({ calorieIntakeGoal: goal })
                }
                onUpdateDietSettings={handleUpdateDietSettings}
                onToggleRule={handleToggleDietRule}
                onAddRule={handleAddDietRule}
                onDeleteRule={handleDeleteDietRule}
                onAskIaspfty={(prompt) => handleSendMessage(prompt, 'iaspfty')}
                languageCode={language.code}
                languageName={language.name}
                languageNative={language.native}
                isOnline={offlineInstall.isOnline}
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
        <div className="hidden xl:block w-[400px] shrink-0 h-[calc(100vh-100px)] sticky top-[100px]">
          <CompanionPanel
            activePersona={state.activePersona}
            messages={state.messages}
            loading={chatLoading}
            language={language}
            ui={ui}
            isOnline={offlineInstall.isOnline}
            hooponoponoPulse={hooponoponoPulse}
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
              isOnline={offlineInstall.isOnline}
              hooponoponoPulse={hooponoponoPulse}
              onSwitchPersona={handleSwitchPersona}
              onSendMessage={(text) => handleSendMessage(text)}
              onCloseMobile={() => setMobileChatOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Connect Bluetooth Watch/Devices & Offline Access Modal */}
      <ConnectModal
        key={connectOpen ? connectInitialTab : 'closed'}
        open={connectOpen}
        initialTab={connectInitialTab}
        onClose={() => setConnectOpen(false)}
        btSupported={bluetooth.isSupported}
        btConnecting={bluetooth.connecting}
        connectedDevice={bluetooth.connectedDevice}
        pairedHistory={bluetooth.pairedHistory}
        btError={bluetooth.error}
        onConnectBt={bluetooth.connect}
        onDisconnectBt={bluetooth.disconnectDevice}
        onForgetDevice={bluetooth.forgetPaired}
        isOnline={offlineInstall.isOnline}
        swSupported={offlineInstall.swSupported}
        offlineCaching={offlineInstall.offlineCaching}
        offlineSavedAt={offlineInstall.offlineSavedAt}
        offlineError={offlineInstall.offlineError}
        isInstallable={offlineInstall.isInstallable}
        isInstalled={offlineInstall.isInstalled}
        isIOS={offlineInstall.isIOS}
        onCacheOffline={offlineInstall.cacheForOffline}
        onInstallApp={offlineInstall.installApp}
      />
    </div>
  );
}
