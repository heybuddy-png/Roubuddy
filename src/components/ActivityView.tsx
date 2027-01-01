import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  Droplets,
  Flame,
  Footprints,
  HeartPulse,
  MapPin,
  Minus,
  Pause,
  Play,
  Plus,
  Route,
  SlidersHorizontal,
  Square,
  Trash2,
  Utensils,
} from 'lucide-react';
import type {
  ActivityKind,
  ActivityLogEntry,
  ActivitySettings,
  DailyActivityRecord,
  DistanceUnit,
  MealEntry,
  MealKind,
} from '../types';
import type { UiStrings } from '../data/languages';
import {
  emptyDailyActivity,
  estimateCaloriesFromSteps,
  estimateSessionMetrics,
  formatDistance,
  getTodayKey,
  haversineKm,
  kmToDisplayDistance,
  shiftDateKey,
  stepsToDistanceKm,
} from '../lib/storage';
import { AudioTrackBar } from './AudioTrackBar';
import { OutdoorMapTracker } from './OutdoorMapTracker';
import type { ConnectedDeviceState } from '../hooks/useBluetoothDevices';

interface ActivityViewProps {
  todayActivity: DailyActivityRecord;
  activityHistory: Record<string, DailyActivityRecord>;
  activityLogs: ActivityLogEntry[];
  mealLogs: MealEntry[];
  settings: ActivitySettings;
  referenceWeightKg: number;
  languageCode?: string;
  ui: UiStrings;
  lastCompliment: string | null;
  onAddSteps: (steps: number, customDistanceKm?: number, customMinutes?: number) => void;
  onLogSession: (entry: {
    kind: ActivityKind;
    activeMinutes: number;
    distanceKm?: number;
    note: string;
  }) => void;
  onDeleteSession: (id: string) => void;
  onAddMeal: (title: string, mealKind: MealKind, calories: number) => void;
  onDeleteMeal: (id: string) => void;
  onUpdateWater: (delta: number) => void;
  onUpdateSettings: (partial: Partial<ActivitySettings>) => void;
  onAskIaspfty: (prompt: string) => void;
  connectedDevice?: ConnectedDeviceState | null;
  onOpenConnect?: () => void;
}

type TrendMetric = 'steps' | 'distance' | 'calories';

const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  walk: 'Walking',
  jog: 'Jogging',
  run: 'Running',
  cycle: 'Cycling',
  yoga: 'Yoga / Stretch',
  stairs: 'Stairs',
  badminton: 'Badminton',
  cricket: 'Cricket',
  football: 'Football',
  basketball: 'Basketball',
  tennis: 'Tennis',
  swimming: 'Swimming',
  skipping: 'Jump Rope / Skipping',
  strength: 'Strength Training',
  dance: 'Dance Workout',
};

const MEAL_LABELS: Record<MealKind, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

const QUICK_MEALS: Array<{ title: string; kind: MealKind; calories: number }> = [
  { title: 'Fruit bowl', kind: 'snack', calories: 120 },
  { title: 'Yogurt & nuts', kind: 'snack', calories: 190 },
  { title: 'Balanced lunch plate', kind: 'lunch', calories: 520 },
  { title: 'Light evening meal', kind: 'dinner', calories: 440 },
];

export function ActivityView({
  todayActivity,
  activityHistory,
  activityLogs,
  mealLogs,
  settings,
  referenceWeightKg,
  languageCode = 'en',
  ui,
  lastCompliment,
  onAddSteps,
  onLogSession,
  onDeleteSession,
  onAddMeal,
  onDeleteMeal,
  onUpdateWater,
  onUpdateSettings,
  onAskIaspfty,
  connectedDevice,
  onOpenConnect,
}: ActivityViewProps) {
  const today = getTodayKey();
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('steps');
  const [showSettings, setShowSettings] = useState(false);

  // Manual step / session / meal forms
  const [customStepsInput, setCustomStepsInput] = useState('');
  const [sessionKind, setSessionKind] = useState<ActivityKind>('walk');
  const [sessionMinutes, setSessionMinutes] = useState('25');
  const [sessionDist, setSessionDist] = useState('');
  const [sessionNote, setSessionNote] = useState('');
  const [mealTitle, setMealTitle] = useState('');
  const [mealKind, setMealKind] = useState<MealKind>('snack');
  const [mealCalories, setMealCalories] = useState('');

  // Live sensor tracking (DeviceMotion step detector + Geolocation GPS distance)
  const [tracking, setTracking] = useState(false);
  const [useGps, setUseGps] = useState(true);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [liveSteps, setLiveSteps] = useState(0);
  const [liveDistanceKm, setLiveDistanceKm] = useState(0);
  const [sensorNotice, setSensorNotice] = useState<string | null>(null);
  const lastStepTimeRef = useRef<number>(0);
  const lastMagRef = useRef<number>(0);
  const prevCoordRef = useRef<{ lat: number; lon: number } | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const stopSensors = () => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    prevCoordRef.current = null;
  };

  useEffect(() => {
    if (!tracking) {
      stopSensors();
      return;
    }

    const timer = window.setInterval(() => {
      setLiveSeconds((s) => s + 1);
    }, 1000);

    // Accelerometer step detection (mobile / supported hardware)
    const hasMotion = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;
      const mag = Math.sqrt(x * x + y * y + z * z);
      const delta = Math.abs(mag - lastMagRef.current);
      lastMagRef.current = mag;

      const now = Date.now();
      // Peak threshold tuned for steady walking pace with debounce
      if (delta > 3.2 && now - lastStepTimeRef.current > 330) {
        lastStepTimeRef.current = now;
        setLiveSteps((prev) => prev + 1);
        if (!useGps) {
          setLiveDistanceKm((d) => Number((d + settings.strideCm / 100000).toFixed(4)));
        }
      }
    };

    if (hasMotion) {
      window.addEventListener('devicemotion', handleMotion);
    }

    // Optional GPS distance tracking (Haversine formula)
    if (useGps && 'geolocation' in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          if (pos.coords.accuracy > 50) return;
          const next = { lat: pos.coords.latitude, lon: pos.coords.longitude };
          if (prevCoordRef.current) {
            const deltaKm = haversineKm(
              prevCoordRef.current.lat,
              prevCoordRef.current.lon,
              next.lat,
              next.lon
            );
            // Filter GPS jitter below 4 meters and impossible jumps above 200m per tick
            if (deltaKm >= 0.004 && deltaKm <= 0.2) {
              setLiveDistanceKm((d) => Number((d + deltaKm).toFixed(4)));
            }
          }
          prevCoordRef.current = next;
        },
        () => {
          setSensorNotice(
            'Location permission unavailable — timer is still running. You can also log distance or steps manually.'
          );
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
    }

    return () => {
      window.clearInterval(timer);
      if (hasMotion) {
        window.removeEventListener('devicemotion', handleMotion);
      }
      stopSensors();
    };
  }, [tracking, useGps, settings.strideCm]);

  const handleStartLive = async () => {
    setSensorNotice(null);
    // Request iOS 13+ motion permission when needed
    const dm = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof dm?.requestPermission === 'function') {
      try {
        const res = await dm.requestPermission();
        if (res !== 'granted') {
          setSensorNotice(
            'Motion sensor access denied. Timer & manual step buttons remain ready to use.'
          );
        }
      } catch {
        setSensorNotice('Motion sensor unavailable on this device. Timer and quick logging are ready.');
      }
    } else if (!('DeviceMotionEvent' in window)) {
      setSensorNotice('No step sensor detected on this device — use quick-add or log a walk below.');
    }
    setTracking(true);
  };

  const handleFinishLive = () => {
    setTracking(false);
    const mins = Math.max(1, Math.round(liveSeconds / 60));
    const computedDist =
      liveDistanceKm > 0
        ? Number(liveDistanceKm.toFixed(2))
        : stepsToDistanceKm(liveSteps, settings.strideCm);
    if (liveSteps > 0 || computedDist > 0) {
      onAddSteps(liveSteps, computedDist, mins);
    } else if (liveSeconds >= 30) {
      onLogSession({
        kind: 'walk',
        activeMinutes: mins,
        note: 'Live timed walk',
      });
    }
    setLiveSeconds(0);
    setLiveSteps(0);
    setLiveDistanceKm(0);
    setSensorNotice(null);
  };

  // Calculations
  const todayMeals = useMemo(
    () => mealLogs.filter((m) => m.date === today),
    [mealLogs, today]
  );
  const todaySessions = useMemo(
    () => activityLogs.filter((a) => a.date === today),
    [activityLogs, today]
  );

  const totalIntake = useMemo(
    () => todayMeals.reduce((sum, m) => sum + m.calories, 0),
    [todayMeals]
  );
  const netCalories = totalIntake - todayActivity.caloriesBurned;
  const stepPct = Math.min(100, Math.round((todayActivity.steps / Math.max(1, settings.stepGoal)) * 100));
  const burnPct = Math.min(
    100,
    Math.round((todayActivity.caloriesBurned / Math.max(1, settings.activeCalorieGoal)) * 100)
  );
  const intakePct = Math.min(
    100,
    Math.round((totalIntake / Math.max(1, settings.calorieIntakeGoal)) * 100)
  );
  const waterPct = Math.min(
    100,
    Math.round((todayActivity.waterCups / Math.max(1, settings.waterGoalCups)) * 100)
  );

  // Live pace calculation
  const liveDisplayDist =
    liveDistanceKm > 0 ? liveDistanceKm : stepsToDistanceKm(liveSteps, settings.strideCm);
  const liveCalories = estimateCaloriesFromSteps(liveSteps, referenceWeightKg);
  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  const livePaceText = (() => {
    const distUnitVal = kmToDisplayDistance(liveDisplayDist, settings.distanceUnit);
    if (distUnitVal < 0.05 || liveSeconds < 10) return '—';
    const minsPerUnit = liveSeconds / 60 / distUnitVal;
    const whole = Math.floor(minsPerUnit);
    const rem = Math.round((minsPerUnit - whole) * 60);
    return `${whole}:${String(rem).padStart(2, '0')} /${settings.distanceUnit}`;
  })();

  // 7-day trend data
  const trendDays = useMemo(() => {
    const list: Array<{ key: string; label: string; value: number; display: string; isToday: boolean }> = [];
    for (let i = 6; i >= 0; i--) {
      const key = shiftDateKey(i);
      const [y, m, d] = key.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const rec = key === today ? todayActivity : activityHistory[key] ?? emptyDailyActivity(key);
      let value = rec.steps;
      let display = rec.steps.toLocaleString();
      if (trendMetric === 'distance') {
        value = kmToDisplayDistance(rec.distanceKm, settings.distanceUnit);
        display = `${value.toFixed(1)}`;
      } else if (trendMetric === 'calories') {
        value = rec.caloriesBurned;
        display = `${rec.caloriesBurned}`;
      }
      list.push({
        key,
        label: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        value,
        display,
        isToday: key === today,
      });
    }
    return list;
  }, [activityHistory, todayActivity, today, trendMetric, settings.distanceUnit]);

  const maxTrendVal = useMemo(() => {
    const goalRef =
      trendMetric === 'steps'
        ? settings.stepGoal
        : trendMetric === 'calories'
        ? settings.activeCalorieGoal
        : kmToDisplayDistance(stepsToDistanceKm(settings.stepGoal, settings.strideCm), settings.distanceUnit);
    const highest = Math.max(...trendDays.map((d) => d.value), goalRef, 1);
    return highest * 1.1;
  }, [trendDays, trendMetric, settings]);

  const previewSession = estimateSessionMetrics(
    sessionKind,
    Number(sessionMinutes) || 0,
    referenceWeightKg,
    settings.strideCm,
    sessionDist
      ? settings.distanceUnit === 'mi'
        ? Number(sessionDist) / 0.621371
        : Number(sessionDist)
      : undefined
  );

  const handleCustomStepsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Math.round(Number(customStepsInput));
    if (!Number.isFinite(n) || n <= 0) return;
    onAddSteps(n);
    setCustomStepsInput('');
  };

  const handleSessionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.round(Number(sessionMinutes));
    if (!Number.isFinite(mins) || mins <= 0) return;
    const rawDist = Number(sessionDist);
    const distKm =
      Number.isFinite(rawDist) && rawDist > 0
        ? settings.distanceUnit === 'mi'
          ? rawDist / 0.621371
          : rawDist
        : undefined;
    onLogSession({
      kind: sessionKind,
      activeMinutes: mins,
      distanceKm: distKm,
      note: sessionNote.trim(),
    });
    setSessionDist('');
    setSessionNote('');
  };

  const handleMealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cals = Math.round(Number(mealCalories));
    if (!mealTitle.trim() || !Number.isFinite(cals) || cals <= 0) return;
    onAddMeal(mealTitle.trim(), mealKind, cals);
    setMealTitle('');
    setMealCalories('');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 max-w-xl">
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            {ui.activityTitle}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
            {ui.activitySubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] p-1">
            {(['km', 'mi'] as DistanceUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUpdateSettings({ distanceUnit: u })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  settings.distanceUnit === u
                    ? 'bg-white text-[var(--ink)] shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Goals</span>
          </button>
        </div>
      </section>

      {/* Unique compliment celebration */}
      {lastCompliment && (
        <div
          role="status"
          className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-5 py-3.5 text-sm font-medium text-[#131b2e]"
        >
          {lastCompliment}
        </div>
      )}

      {/* Goals & Stride Settings Drawer */}
      {showSettings && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Daily targets & stride
            </h2>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Done
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs text-[var(--ink-muted)]">Step goal</span>
              <input
                type="number"
                min="1000"
                max="50000"
                step="500"
                value={settings.stepGoal}
                onChange={(e) =>
                  onUpdateSettings({ stepGoal: Math.max(1000, Number(e.target.value) || 8000) })
                }
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[var(--ink-muted)]">Active kcal goal</span>
              <input
                type="number"
                min="100"
                max="3000"
                step="50"
                value={settings.activeCalorieGoal}
                onChange={(e) =>
                  onUpdateSettings({
                    activeCalorieGoal: Math.max(100, Number(e.target.value) || 400),
                  })
                }
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[var(--ink-muted)]">Daily kcal guide</span>
              <input
                type="number"
                min="1200"
                max="5000"
                step="50"
                value={settings.calorieIntakeGoal}
                onChange={(e) =>
                  onUpdateSettings({
                    calorieIntakeGoal: Math.max(1200, Number(e.target.value) || 2000),
                  })
                }
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[var(--ink-muted)]">Water goal (cups)</span>
              <input
                type="number"
                min="1"
                max="20"
                value={settings.waterGoalCups}
                onChange={(e) =>
                  onUpdateSettings({
                    waterGoalCups: Math.max(1, Math.min(20, Number(e.target.value) || 8)),
                  })
                }
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[var(--ink-muted)]">Stride length (cm)</span>
              <input
                type="number"
                min="40"
                max="120"
                value={settings.strideCm}
                onChange={(e) =>
                  onUpdateSettings({
                    strideCm: Math.max(40, Math.min(120, Number(e.target.value) || 72)),
                  })
                }
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Estimates use your stride length ({settings.strideCm} cm) and latest weight ({referenceWeightKg} kg). Adjust anytime.
          </p>
        </section>
      )}

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Steps today</span>
            <Footprints className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <div className="font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {todayActivity.steps.toLocaleString()}
          </div>
          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${stepPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] tabular-nums">
              <span>{stepPct}% of goal</span>
              <span>Goal {settings.stepGoal.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Distance</span>
            <Route className="w-4 h-4 text-[#0f766e]" />
          </div>
          <div className="font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {formatDistance(todayActivity.distanceKm, settings.distanceUnit)}
          </div>
          <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
            {todayActivity.activeMinutes} active minutes today
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Active calories burned</span>
            <Flame className="w-4 h-4 text-[#d97706]" />
          </div>
          <div className="font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {todayActivity.caloriesBurned.toLocaleString()} kcal
          </div>
          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#d97706] transition-all duration-300"
                style={{ width: `${burnPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] tabular-nums">
              <span>{burnPct}% of goal</span>
              <span>Goal {settings.activeCalorieGoal}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Hydration</span>
            <Droplets className="w-4 h-4 text-[#0284c7]" />
          </div>
          <div className="flex items-center justify-between">
            <div className="font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
              {todayActivity.waterCups} / {settings.waterGoalCups}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Remove one cup of water"
                onClick={() => onUpdateWater(-1)}
                className="rounded-md border border-[var(--line)] p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Add one cup of water"
                onClick={() => onUpdateWater(1)}
                className="rounded-md bg-[#0284c7] p-1 text-white hover:bg-[#0369a1] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0284c7] transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
              {(todayActivity.waterCups * 0.25).toFixed(2)} L logged
            </div>
          </div>
        </div>
      </section>

      {/* Bluetooth Watch / Sensor Quick Strip */}
      {onOpenConnect && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-[var(--surface-muted)] flex items-center justify-center text-[var(--accent)] shrink-0">
              {connectedDevice ? (
                <HeartPulse className="w-4 h-4 text-[#dc2626]" />
              ) : (
                <Bluetooth className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--ink)] truncate">
                {connectedDevice ? connectedDevice.name : 'Connect watch or Bluetooth sensor'}
              </div>
              <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                {connectedDevice
                  ? `${
                      connectedDevice.heartRateBpm !== null
                        ? `${connectedDevice.heartRateBpm} bpm live`
                        : 'Connected'
                    }${
                      connectedDevice.batteryPct !== null
                        ? ` · ${connectedDevice.batteryPct}% battery`
                        : ''
                    }`
                  : 'Pair heart-rate straps, smartwatches, or fitness accessories via Web Bluetooth.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenConnect}
            className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors whitespace-nowrap cursor-pointer shrink-0"
          >
            {connectedDevice ? 'Manage device' : 'Connect device'}
          </button>
        </section>
      )}

      {/* Live Walk Tracker & Quick Step Adder */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                Live step & GPS tracker
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Counts steps via motion sensor and optional GPS distance on supported devices.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-muted)] cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={useGps}
                disabled={tracking}
                onChange={(e) => setUseGps(e.target.checked)}
                className="rounded border-[var(--line)]"
              />
              <MapPin className="w-3.5 h-3.5" />
              <span>Use GPS</span>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[var(--line)] py-4">
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Timer</div>
              <div className="mt-1 font-mono text-xl font-medium tabular-nums text-[var(--ink)]">
                {formatClock(liveSeconds)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Session steps</div>
              <div className="mt-1 font-mono text-xl font-medium tabular-nums text-[var(--ink)]">
                {liveSteps.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Distance</div>
              <div className="mt-1 font-mono text-xl font-medium tabular-nums text-[var(--ink)]">
                {formatDistance(liveDisplayDist, settings.distanceUnit)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-muted)]">Pace / kcal</div>
              <div className="mt-1 font-mono text-sm font-medium tabular-nums text-[var(--ink)]">
                {livePaceText} · {liveCalories}
              </div>
            </div>
          </div>

          {sensorNotice && (
            <p className="text-xs text-[#92400e] bg-[#fffbeb] border border-[#fde68a] rounded-lg px-3.5 py-2">
              {sensorNotice}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!tracking ? (
              <button
                type="button"
                onClick={handleStartLive}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{liveSeconds > 0 ? 'Resume session' : 'Start live walk'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTracking(false)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#d97706] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#b45309] transition-colors cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </button>
            )}

            {(tracking || liveSeconds > 0 || liveSteps > 0) && (
              <button
                type="button"
                onClick={handleFinishLive}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Save to today</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick add steps */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Quick add steps
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Sync from your watch or add a walk anytime.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[100, 500, 1000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => onAddSteps(amt)}
                className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] py-2.5 text-sm font-mono font-medium tabular-nums text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                +{amt.toLocaleString()}
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomStepsSubmit} className="flex items-center gap-2 pt-1">
            <input
              type="number"
              min="1"
              max="50000"
              value={customStepsInput}
              onChange={(e) => setCustomStepsInput(e.target.value)}
              placeholder="Custom steps (e.g. 2500)"
              className="flex-1 min-w-0 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2 text-sm tabular-nums"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors cursor-pointer shrink-0"
            >
              Add
            </button>
          </form>

          <button
            type="button"
            onClick={() =>
              onAskIaspfty(
                `I'm at ${todayActivity.steps.toLocaleString()} steps (${formatDistance(
                  todayActivity.distanceKm,
                  settings.distanceUnit
                )}), ${todayActivity.caloriesBurned} active calories burned, ${totalIntake} kcal logged from meals, and ${todayActivity.waterCups} cups of water today. Celebrate my effort and give me one quick encouraging tip!`
              )
            }
            className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            Share progress with Iaspfty
          </button>
        </div>
      </section>

      {/* Google Maps Outdoor Jogging & Activity Route Tracker */}
      <OutdoorMapTracker
        distanceUnit={settings.distanceUnit}
        languageCode={languageCode}
        onSaveOutdoorSession={onLogSession}
      />

      {/* Walking Song Player (local private audio upload) */}
      <AudioTrackBar
        category="walking"
        title="Walking & workout music"
        subtitle="Add your favorite songs to play while walking, running, or playing sports."
        addButtonLabel="Add walking song"
        accentColor="#2563eb"
      />

      {/* 7-Day Trend Chart */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              7-day movement trend
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Compare your daily momentum over the past week.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] p-1 self-start sm:self-auto">
            {(
              [
                { id: 'steps', label: 'Steps' },
                { id: 'distance', label: `Distance (${settings.distanceUnit})` },
                { id: 'calories', label: 'Calories' },
              ] as Array<{ id: TrendMetric; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setTrendMetric(m.id)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  trendMetric === m.id
                    ? 'bg-white text-[var(--ink)] shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-3 items-end h-48 pt-4">
          {trendDays.map((d) => {
            const heightPct = Math.min(100, Math.round((d.value / maxTrendVal) * 100));
            return (
              <div key={d.key} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                  {d.display}
                </span>
                <div className="w-full max-w-[44px] h-32 rounded-lg bg-[var(--surface-muted)] flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      d.isToday
                        ? 'bg-[var(--accent)]'
                        : trendMetric === 'calories'
                        ? 'bg-[#f59e0b]'
                        : trendMetric === 'distance'
                        ? 'bg-[#0f766e]'
                        : 'bg-[#60a5fa]'
                    }`}
                    style={{ height: `${Math.max(heightPct, d.value > 0 ? 10 : 0)}%` }}
                  />
                </div>
                <span
                  className={`text-xs ${
                    d.isToday ? 'font-semibold text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Calorie Balance & Meal Log + Workout Session Logger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Calorie Intake & Balance */}
        <section className="lg:col-span-6 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                Calorie log & balance
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {totalIntake} / {settings.calorieIntakeGoal} kcal
            </span>
          </div>

          <div className="space-y-2">
            <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0f766e] transition-all duration-300"
                style={{ width: `${intakePct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
              <span>Intake: {totalIntake} kcal</span>
              <span>Active burn: −{todayActivity.caloriesBurned} kcal</span>
              <span className="font-medium text-[var(--ink)]">
                Net: {netCalories.toLocaleString()} kcal
              </span>
            </div>
          </div>

          <form onSubmit={handleMealSubmit} className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                maxLength={80}
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
                placeholder="Meal or snack name"
                className="sm:col-span-6 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm"
              />
              <select
                value={mealKind}
                onChange={(e) => setMealKind(e.target.value as MealKind)}
                className="sm:col-span-3 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-2 py-2 text-xs"
              >
                {Object.entries(MEAL_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min="1"
                max="4000"
                value={mealCalories}
                onChange={(e) => setMealCalories(e.target.value)}
                placeholder="kcal"
                className="sm:col-span-3 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_MEALS.map((qm) => (
                  <button
                    key={qm.title}
                    type="button"
                    onClick={() => onAddMeal(qm.title, qm.kind, qm.calories)}
                    className="rounded-md border border-[var(--line)] bg-[var(--canvas)] px-2 py-1 text-[11px] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    + {qm.title} ({qm.calories})
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Log meal
              </button>
            </div>
          </form>

          {todayMeals.length > 0 ? (
            <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-1 max-h-56 overflow-y-auto">
              {todayMeals.map((meal) => (
                <li key={meal.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--ink)] truncate">
                      {meal.title}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {MEAL_LABELS[meal.mealKind]}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-medium tabular-nums text-[var(--ink)]">
                      {meal.calories} kcal
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${meal.title}`}
                      onClick={() => onDeleteMeal(meal.id)}
                      className="rounded p-1 text-[var(--ink-muted)] hover:bg-[#fee2e2] hover:text-[#b91c1c] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--ink-muted)] border-t border-[var(--line)] pt-3">
              No meals logged today yet — mindful awareness only, never strict pressure.
            </p>
          )}
        </section>

        {/* Log Activity Session + History */}
        <section className="lg:col-span-6 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Log movement session
            </h2>
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              Est. ~{previewSession.caloriesBurned} kcal
            </span>
          </div>

          <form onSubmit={handleSessionSubmit} className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--ink-muted)]">Activity</span>
                <select
                  value={sessionKind}
                  onChange={(e) => setSessionKind(e.target.value as ActivityKind)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-2.5 py-2 text-xs"
                >
                  {Object.entries(ACTIVITY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--ink-muted)]">Minutes</span>
                <input
                  type="number"
                  min="1"
                  max="360"
                  required
                  value={sessionMinutes}
                  onChange={(e) => setSessionMinutes(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Dist ({settings.distanceUnit}, opt)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={sessionDist}
                  onChange={(e) => setSessionDist(e.target.value)}
                  placeholder={`${kmToDisplayDistance(previewSession.distanceKm, settings.distanceUnit)}`}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
                />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={80}
                value={sessionNote}
                onChange={(e) => setSessionNote(e.target.value)}
                placeholder="Optional note (e.g. Evening park loop)"
                className="flex-1 min-w-0 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-hover)] cursor-pointer shrink-0"
              >
                Save session
              </button>
            </div>
          </form>

          {todaySessions.length > 0 ? (
            <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-1 max-h-56 overflow-y-auto">
              {todaySessions.map((session) => (
                <li key={session.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--ink)] truncate">
                      {ACTIVITY_LABELS[session.kind]}
                      {session.note ? ` · ${session.note}` : ''}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                      {session.activeMinutes} min
                      {session.steps > 0 ? ` · ${session.steps.toLocaleString()} steps` : ''}
                      {session.distanceKm > 0
                        ? ` · ${formatDistance(session.distanceKm, settings.distanceUnit)}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-medium tabular-nums text-[#d97706]">
                      {session.caloriesBurned} kcal
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${ACTIVITY_LABELS[session.kind]} session`}
                      onClick={() => onDeleteSession(session.id)}
                      className="rounded p-1 text-[var(--ink-muted)] hover:bg-[#fee2e2] hover:text-[#b91c1c] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--ink-muted)] border-t border-[var(--line)] pt-3">
              No movement sessions logged today yet. Even a short stretch counts!
            </p>
          )}
        </section>
      </div>

      <p className="text-[11px] text-[var(--ink-muted)]">
        Calorie and distance numbers are general wellness estimates stored privately on your device — not medical advice.
      </p>
    </div>
  );
}
