import type {
  ActivityKind,
  ActivityLogEntry,
  ActivitySettings,
  AppState,
  DailyActivityRecord,
  DayRecord,
  DietRule,
  DietSettings,
  DistanceUnit,
  HydrationSittingSettings,
  MealEntry,
  RoutineTask,
  WeightEntry,
  WellnessHabit,
} from '../types';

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

  const defaultActivitySettings: ActivitySettings = {
    stepGoal: 8000,
    activeCalorieGoal: 400,
    calorieIntakeGoal: 2000,
    waterGoalCups: 8,
    strideCm: 72,
    distanceUnit: 'km',
  };

  const activityHistory: Record<string, DailyActivityRecord> = {};
  const stepSamples = [6850, 8420, 5940, 9130, 7610, 8280];
  for (let i = 1; i <= 6; i++) {
    const key = shiftDateKey(i);
    const steps = stepSamples[i - 1];
    const dist = Number(((steps * 72) / 100000).toFixed(2));
    const kcal = Math.round(steps * 0.042);
    const mins = Math.round(steps / 105);
    activityHistory[key] = {
      date: key,
      steps,
      distanceKm: dist,
      caloriesBurned: kcal,
      activeMinutes: mins,
      waterCups: i % 2 === 0 ? 7 : 6,
    };
  }
  activityHistory[today] = {
    date: today,
    steps: 4250,
    distanceKm: Number(((4250 * 72) / 100000).toFixed(2)),
    caloriesBurned: 185,
    activeMinutes: 38,
    waterCups: 3,
  };

  const activityLogs: ActivityLogEntry[] = [
    {
      id: 'act-1',
      date: today,
      kind: 'walk',
      steps: 2450,
      distanceKm: 1.76,
      caloriesBurned: 105,
      activeMinutes: 22,
      note: 'Morning sunlight stroll',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'act-2',
      date: today,
      kind: 'stairs',
      steps: 420,
      distanceKm: 0.25,
      caloriesBurned: 38,
      activeMinutes: 6,
      note: 'Quick break stairs',
      createdAt: new Date().toISOString(),
    },
  ];

  const mealLogs: MealEntry[] = [
    {
      id: 'meal-1',
      date: today,
      title: 'Oatmeal with fruit & almonds',
      mealKind: 'breakfast',
      calories: 380,
      proteinG: 12,
      carbsG: 56,
      fatG: 11,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'meal-2',
      date: today,
      title: 'Home-style grain bowl & greens',
      mealKind: 'lunch',
      calories: 520,
      proteinG: 22,
      carbsG: 62,
      fatG: 16,
      createdAt: new Date().toISOString(),
    },
  ];

  const defaultHydrationSitting: HydrationSittingSettings = {
    hydrationAlertEnabled: true,
    hydrationIntervalMin: 60,
    sittingAlertEnabled: true,
    sittingIntervalMin: 45,
    standBreaksGoal: 8,
    standBreaksDate: today,
    standBreaksCount: 2,
    browserNotificationsEnabled: false,
  };

  const defaultDietRules: DietRule[] = [
    {
      id: 'rule-water',
      title: 'Sip a glass of water before meals',
      note: 'Supports steady hydration and gentle portion pacing.',
      checkedDates: [today],
    },
    {
      id: 'rule-plate',
      title: 'Fill half your plate with vegetables or fruit',
      note: 'Brings fiber, color, and natural fullness to lunch and dinner.',
      checkedDates: [],
    },
    {
      id: 'rule-protein',
      title: 'Include a protein source at every main meal',
      note: 'Dal, eggs, curd, paneer, tofu, beans, fish, or lean poultry help sustain energy.',
      checkedDates: [],
    },
    {
      id: 'rule-mindful',
      title: 'Eat calmly without rushing or doom-scrolling',
      note: 'Slow chewing makes it easier to notice comfortable fullness.',
      checkedDates: [],
    },
  ];

  const defaultDietSettings: DietSettings = {
    goalStyle: 'balanced',
    proteinGoalG: 80,
    carbsGoalG: 230,
    fatGoalG: 60,
  };

  return {
    tasks,
    dayHistory,
    weights,
    habits,
    weightUnit: 'kg',
    goalWeight: 70,
    activityHistory,
    activityLogs,
    mealLogs,
    activitySettings: defaultActivitySettings,
    hydrationSitting: defaultHydrationSitting,
    dietRules: defaultDietRules,
    dietSettings: defaultDietSettings,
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
      activityHistory:
        parsed.activityHistory && typeof parsed.activityHistory === 'object'
          ? parsed.activityHistory
          : fallback.activityHistory,
      activityLogs: Array.isArray(parsed.activityLogs)
        ? parsed.activityLogs
        : fallback.activityLogs,
      mealLogs: Array.isArray(parsed.mealLogs) ? parsed.mealLogs : fallback.mealLogs,
      activitySettings:
        parsed.activitySettings && typeof parsed.activitySettings === 'object'
          ? { ...fallback.activitySettings, ...parsed.activitySettings }
          : fallback.activitySettings,
      hydrationSitting:
        parsed.hydrationSitting && typeof parsed.hydrationSitting === 'object'
          ? {
              ...fallback.hydrationSitting,
              ...parsed.hydrationSitting,
              standBreaksCount:
                parsed.hydrationSitting.standBreaksDate === getTodayKey()
                  ? Number(parsed.hydrationSitting.standBreaksCount) || 0
                  : 0,
              standBreaksDate: getTodayKey(),
            }
          : fallback.hydrationSitting,
      dietRules:
        Array.isArray(parsed.dietRules) && parsed.dietRules.length > 0
          ? parsed.dietRules
          : fallback.dietRules,
      dietSettings:
        parsed.dietSettings && typeof parsed.dietSettings === 'object'
          ? { ...fallback.dietSettings, ...parsed.dietSettings }
          : fallback.dietSettings,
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

export function stepsToDistanceKm(steps: number, strideCm = 72): number {
  return Number(((Math.max(0, steps) * strideCm) / 100000).toFixed(2));
}

export function kmToDisplayDistance(km: number, unit: DistanceUnit): number {
  if (unit === 'mi') return Number((km * 0.621371).toFixed(2));
  return Number(km.toFixed(2));
}

export function formatDistance(km: number, unit: DistanceUnit): string {
  return `${kmToDisplayDistance(km, unit).toFixed(2)} ${unit}`;
}

export function estimateCaloriesFromSteps(steps: number, weightKg = 70): number {
  // General everyday estimate (~0.00057 kcal per step per kg body weight)
  const kcalPerStep = 0.00057 * Math.max(40, Math.min(180, weightKg));
  return Math.round(Math.max(0, steps) * kcalPerStep);
}

const MET_BY_ACTIVITY: Record<ActivityKind, number> = {
  walk: 3.3,
  jog: 7.0,
  run: 9.5,
  cycle: 6.5,
  yoga: 2.8,
  stairs: 8.0,
  badminton: 5.5,
  cricket: 4.8,
  football: 7.5,
  basketball: 6.8,
  tennis: 7.3,
  swimming: 7.0,
  skipping: 10.0,
  strength: 5.0,
  dance: 5.5,
};

const STEPS_PER_MIN_EQUIV: Record<ActivityKind, number> = {
  walk: 105,
  jog: 145,
  run: 165,
  cycle: 0,
  yoga: 0,
  stairs: 75,
  badminton: 85,
  cricket: 60,
  football: 115,
  basketball: 105,
  tennis: 95,
  swimming: 0,
  skipping: 110,
  strength: 25,
  dance: 95,
};

export function estimateSessionMetrics(
  kind: ActivityKind,
  minutes: number,
  weightKg = 70,
  strideCm = 72,
  explicitDistanceKm?: number
): { steps: number; distanceKm: number; caloriesBurned: number } {
  const safeMins = Math.max(1, minutes);
  const safeWeight = Math.max(40, Math.min(180, weightKg));
  const met = MET_BY_ACTIVITY[kind] ?? 3.5;
  const caloriesBurned = Math.round((met * 3.5 * safeWeight) / 200 * safeMins);
  const steps = Math.round((STEPS_PER_MIN_EQUIV[kind] ?? 0) * safeMins);
  const distanceKm =
    typeof explicitDistanceKm === 'number' && explicitDistanceKm > 0
      ? Number(explicitDistanceKm.toFixed(2))
      : kind === 'cycle'
      ? Number((safeMins * 0.25).toFixed(2))
      : stepsToDistanceKm(steps, strideCm);

  return { steps, distanceKm, caloriesBurned };
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function emptyDailyActivity(date: string): DailyActivityRecord {
  return {
    date,
    steps: 0,
    distanceKm: 0,
    caloriesBurned: 0,
    activeMinutes: 0,
    waterCups: 0,
  };
}

