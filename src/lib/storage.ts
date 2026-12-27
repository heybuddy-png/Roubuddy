import type { AppState, DayRecord, RoutineTask, WeightEntry, WellnessHabit } from '../types';

const STORAGE_KEY = 'roubuddy_state_v1';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return getTodayKey(d);
}

export function formatTime12h(hhmm: string | null): string {
  if (!hhmm) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatFriendlyDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function createInitialState(): AppState {
  const today = getTodayKey();
  const tasks: RoutineTask[] = [
    {
      id: 'task-1',
      title: 'Morning water & sunlight stretch',
      order: 0,
      reminderTime: '07:30',
      completedDates: [today],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-2',
      title: 'Focused deep-work block (45 min)',
      order: 1,
      reminderTime: '09:30',
      completedDates: [],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-3',
      title: 'Mindful lunch & 15-minute walk',
      order: 2,
      reminderTime: '13:00',
      completedDates: [],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-4',
      title: 'Evening study & quick review',
      order: 3,
      reminderTime: '19:00',
      completedDates: [],
      createdAt: new Date().toISOString(),
    },
  ];

  const dayHistory: Record<string, DayRecord> = {};
  const samplePattern = [4, 4, 3, 4, 2, 4, 3, 4, 4, 3, 4, 4, 3];
  for (let i = 1; i <= 13; i++) {
    const key = shiftDateKey(i);
    const done = samplePattern[(i - 1) % samplePattern.length];
    dayHistory[key] = { date: key, completedCount: done, totalCount: 4 };
  }
  dayHistory[today] = { date: today, completedCount: 1, totalCount: tasks.length };

  const weights: WeightEntry[] = [
    { id: 'w-1', date: shiftDateKey(21), weight: 74.8, unit: 'kg', note: 'Starting gently' },
    { id: 'w-2', date: shiftDateKey(14), weight: 74.2, unit: 'kg', note: 'Consistent evening walks' },
    { id: 'w-3', date: shiftDateKey(7), weight: 73.7, unit: 'kg', note: 'Drinking more water' },
    { id: 'w-4', date: today, weight: 73.3, unit: 'kg', note: 'Feeling light and focused' },
  ];

  const habits: WellnessHabit[] = [
    {
      id: 'hab-water',
      label: 'Hydrated throughout the day',
      description: 'Sip water regularly instead of waiting to feel thirsty.',
      completedDates: [today],
    },
    {
      id: 'hab-walk',
      label: 'Gentle movement or walk',
      description: 'Even 15–20 relaxed minutes refreshes energy and mood.',
      completedDates: [],
    },
    {
      id: 'hab-meal',
      label: 'Balanced, unhurried meal',
      description: 'Pause, enjoy flavor, and notice gentle fullness.',
      completedDates: [],
    },
    {
      id: 'hab-sleep',
      label: 'Screen-free wind-down',
      description: 'Dim bright lights 30 minutes before rest.',
      completedDates: [],
    },
  ];

  return {
    tasks,
    dayHistory,
    weights,
    habits,
    weightUnit: 'kg',
    goalWeight: 70,
    languageCode: 'en',
    activePersona: 'iaspfty',
    soundEnabled: true,
    usedCompliments: [],
    firedReminders: [],
    messages: [
      {
        id: 'welcome-iaspfty',
        role: 'assistant',
        persona: 'iaspfty',
        summary: 'Ready to help organize your bright, focused day in Roubuddy.',
        mainResponse:
          "Hey! I'm Iaspfty, your daily routine buddy. Your tasks stay in the exact order you pick, and I'm right here with reminders and encouragement. Ready to crush your next step — or switch to Haritha whenever you want to pause and breathe?",
        enhancements: [
          {
            kind: 'motivation',
            text: "You've already finished 1 task today — awesome momentum right out of the gate!",
          },
          {
            kind: 'tip',
            text: 'Try saying: "Add a task: evening yoga, second, at 6:30 PM."',
          },
        ],
        followUpQuestion: 'Would you like to start your next task, "Focused deep-work block (45 min)"?',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const fallback = createInitialState();
    return {
      ...fallback,
      ...parsed,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
      dayHistory: parsed.dayHistory && typeof parsed.dayHistory === 'object' ? parsed.dayHistory : fallback.dayHistory,
      weights: Array.isArray(parsed.weights) ? parsed.weights : fallback.weights,
      habits: Array.isArray(parsed.habits) ? parsed.habits : fallback.habits,
      messages: Array.isArray(parsed.messages) && parsed.messages.length > 0 ? parsed.messages : fallback.messages,
      usedCompliments: Array.isArray(parsed.usedCompliments) ? parsed.usedCompliments : [],
      firedReminders: Array.isArray(parsed.firedReminders) ? parsed.firedReminders : [],
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function calculateStreak(dayHistory: Record<string, DayRecord>): {
  current: number;
  best: number;
} {
  let current = 0;
  const todayKey = getTodayKey();
  const todayRecord = dayHistory[todayKey];
  const startOffset = todayRecord && todayRecord.completedCount > 0 ? 0 : 1;

  for (let i = startOffset; i < 365; i++) {
    const key = shiftDateKey(i);
    const rec = dayHistory[key];
    if (rec && rec.completedCount > 0) {
      current += 1;
    } else {
      break;
    }
  }

  const allDates = Object.keys(dayHistory).sort();
  let best = current;
  let running = 0;
  let prevTime: number | null = null;
  for (const key of allDates) {
    const rec = dayHistory[key];
    const [y, m, d] = key.split('-').map(Number);
    const t = new Date(y, m - 1, d).setHours(12, 0, 0, 0);
    if (rec && rec.completedCount > 0) {
      if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
        running += 1;
      } else {
        running = 1;
      }
      if (running > best) best = running;
      prevTime = t;
    } else {
      running = 0;
      prevTime = null;
    }
  }

  return { current, best };
}

export function normalizeWeight(val: number, from: 'kg' | 'lb', to: 'kg' | 'lb'): number {
  if (from === to) return val;
  if (from === 'kg' && to === 'lb') return Number((val * 2.20462).toFixed(1));
  return Number((val / 2.20462).toFixed(1));
}
