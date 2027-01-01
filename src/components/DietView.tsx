import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { ReceiptScannerCard } from './ReceiptScannerCard';
import type {
  DietGoalStyle,
  DietRule,
  DietSettings,
  MealEntry,
  MealKind,
} from '../types';
import type { UiStrings } from '../data/languages';
import { getTodayKey } from '../lib/storage';

interface DietViewProps {
  mealLogs: MealEntry[];
  calorieIntakeGoal: number;
  caloriesBurnedToday: number;
  dietRules: DietRule[];
  dietSettings: DietSettings;
  ui: UiStrings;
  onAddMeal: (
    title: string,
    mealKind: MealKind,
    calories: number,
    macros?: { proteinG?: number; carbsG?: number; fatG?: number }
  ) => void;
  onDeleteMeal: (id: string) => void;
  onUpdateCalorieGoal: (goal: number) => void;
  onUpdateDietSettings: (partial: Partial<DietSettings>) => void;
  onToggleRule: (ruleId: string) => void;
  onAddRule: (title: string, note: string) => void;
  onDeleteRule: (ruleId: string) => void;
  onAskIaspfty: (prompt: string) => void;
  languageCode?: string;
  languageName?: string;
  languageNative?: string;
  isOnline?: boolean;
}

const GOAL_STYLES: Array<{ id: DietGoalStyle; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced everyday', desc: 'Steady energy with whole foods & flexibility.' },
  { id: 'light_trim', label: 'Gentle calorie trim', desc: 'Modest, sustainable deficit — never extreme.' },
  { id: 'protein_focus', label: 'Protein focus', desc: 'Supports fullness and active sports recovery.' },
  { id: 'plant_forward', label: 'Plant-forward', desc: 'Colorful vegetables, legumes, grains & seeds.' },
];

const QUICK_BALANCED_MEALS: Array<{
  title: string;
  kind: MealKind;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}> = [
  { title: 'Poha with peanuts & lime', kind: 'breakfast', calories: 320, proteinG: 8, carbsG: 48, fatG: 10 },
  { title: 'Dal, brown rice & cucumber salad', kind: 'lunch', calories: 490, proteinG: 19, carbsG: 72, fatG: 11 },
  { title: 'Sprouts & veggie chaat bowl', kind: 'snack', calories: 180, proteinG: 11, carbsG: 26, fatG: 3 },
  { title: 'Paneer or tofu stir-fry & roti', kind: 'dinner', calories: 460, proteinG: 24, carbsG: 44, fatG: 18 },
  { title: 'Curd, banana & chia seeds', kind: 'breakfast', calories: 270, proteinG: 11, carbsG: 36, fatG: 9 },
  { title: 'Hummus & roasted veggie wrap', kind: 'lunch', calories: 410, proteinG: 14, carbsG: 50, fatG: 16 },
];

const CORE_REGULATIONS = [
  {
    title: 'Half-plate produce rule',
    detail: 'Aim to fill roughly half of lunch and dinner with colorful vegetables or fresh fruit for fiber and steady fullness.',
  },
  {
    title: 'No extreme restriction or meal skipping',
    detail: 'Sustainable habits beat crash diets. Keep calorie targets comfortable (generally avoiding overly low extremes).',
  },
  {
    title: 'Hydration pairing',
    detail: 'Pair each meal with water and keep caffeine or sugary drinks mindful later in the evening.',
  },
  {
    title: 'Allergen & body-signal awareness',
    detail: 'Respect food intolerances, allergies, and real hunger/fullness cues. Enjoy treats calmly without guilt.',
  },
];

export function DietView({
  mealLogs,
  calorieIntakeGoal,
  caloriesBurnedToday,
  dietRules,
  dietSettings,
  ui,
  onAddMeal,
  onDeleteMeal,
  onUpdateCalorieGoal,
  onUpdateDietSettings,
  onToggleRule,
  onAddRule,
  onDeleteRule,
  onAskIaspfty,
  languageCode = 'en',
  languageName = 'English',
  languageNative = 'English',
  isOnline = true,
}: DietViewProps) {
  const today = getTodayKey();
  const [mealTitle, setMealTitle] = useState('');
  const [mealKind, setMealKind] = useState<MealKind>('lunch');
  const [mealCals, setMealCals] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealFat, setMealFat] = useState('');
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleNote, setNewRuleNote] = useState('');

  const todayMeals = useMemo(
    () => mealLogs.filter((m) => m.date === today),
    [mealLogs, today]
  );

  const totals = useMemo(() => {
    return todayMeals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        protein: acc.protein + (m.proteinG ?? 0),
        carbs: acc.carbs + (m.carbsG ?? 0),
        fat: acc.fat + (m.fatG ?? 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [todayMeals]);

  const rulesDone = dietRules.filter((r) => r.checkedDates.includes(today)).length;
  const calPct = Math.min(100, Math.round((totals.calories / Math.max(1, calorieIntakeGoal)) * 100));
  const net = totals.calories - caloriesBurnedToday;

  const handleMealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = Math.round(Number(mealCals));
    if (!mealTitle.trim() || !Number.isFinite(kcal) || kcal <= 0) return;
    onAddMeal(mealTitle.trim(), mealKind, kcal, {
      proteinG: Number(mealProtein) > 0 ? Math.round(Number(mealProtein)) : undefined,
      carbsG: Number(mealCarbs) > 0 ? Math.round(Number(mealCarbs)) : undefined,
      fatG: Number(mealFat) > 0 ? Math.round(Number(mealFat)) : undefined,
    });
    setMealTitle('');
    setMealCals('');
    setMealProtein('');
    setMealCarbs('');
    setMealFat('');
  };

  const handleRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleTitle.trim()) return;
    onAddRule(newRuleTitle.trim(), newRuleNote.trim());
    setNewRuleTitle('');
    setNewRuleNote('');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 max-w-xl">
          <h1
            className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]"
            style={{ textWrap: 'balance' }}
          >
            {ui.dietTitle}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
            {ui.dietSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskIaspfty(
              `Suggest a simple, balanced ${dietSettings.goalStyle.replace('_', ' ')} meal idea for today that fits my routine (no medical advice).`
            )
          }
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Meal idea</span>
        </button>
      </section>

      {/* Summary & Macro Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
            <span>Calories logged</span>
            <Utensils className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <div className="font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
            {totals.calories.toLocaleString()} kcal
          </div>
          <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${calPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] tabular-nums">
            <span>Guide {calorieIntakeGoal}</span>
            <span>Net {net.toLocaleString()}</span>
          </div>
        </div>

        {[
          { label: 'Protein', value: totals.protein, goal: dietSettings.proteinGoalG, color: '#0f766e' },
          { label: 'Carbs', value: totals.carbs, goal: dietSettings.carbsGoalG, color: '#2563eb' },
          { label: 'Healthy fats', value: totals.fat, goal: dietSettings.fatGoalG, color: '#d97706' },
        ].map((macro) => {
          const pct = Math.min(100, Math.round((macro.value / Math.max(1, macro.goal)) * 100));
          return (
            <div
              key={macro.label}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 space-y-2.5"
            >
              <div className="text-xs text-[var(--ink-muted)]">{macro.label}</div>
              <div className="font-display text-2xl font-semibold tabular-nums text-[var(--ink)]">
                {macro.value}g
              </div>
              <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: macro.color }}
                />
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                Target ~{macro.goal}g
              </div>
            </div>
          );
        })}
      </section>

      {/* Eating Style & Daily Target */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
            Eating approach & daily guide
          </h2>
          <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
            <span>Daily kcal guide:</span>
            <input
              type="number"
              min={1200}
              max={5000}
              step={50}
              value={calorieIntakeGoal}
              onChange={(e) =>
                onUpdateCalorieGoal(Math.max(1200, Math.min(5000, Number(e.target.value) || 2000)))
              }
              className="w-24 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-2.5 py-1 text-sm tabular-nums text-[var(--ink)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {GOAL_STYLES.map((style) => {
            const active = dietSettings.goalStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => {
                  const presets: Record<DietGoalStyle, { proteinGoalG: number; carbsGoalG: number; fatGoalG: number }> = {
                    balanced: { proteinGoalG: 80, carbsGoalG: 230, fatGoalG: 60 },
                    light_trim: { proteinGoalG: 90, carbsGoalG: 185, fatGoalG: 52 },
                    protein_focus: { proteinGoalG: 115, carbsGoalG: 205, fatGoalG: 58 },
                    plant_forward: { proteinGoalG: 75, carbsGoalG: 245, fatGoalG: 62 },
                  };
                  onUpdateDietSettings({ goalStyle: style.id, ...presets[style.id] });
                }}
                className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--line)] bg-[var(--canvas)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <div className="text-sm font-semibold text-[var(--ink)]">{style.label}</div>
                <div className="mt-1 text-xs text-[var(--ink-muted)] leading-relaxed">
                  {style.desc}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* AI Dietitian Receipt & Plan Scanner */}
      <ReceiptScannerCard
        languageCode={languageCode}
        languageName={languageName}
        languageNative={languageNative}
        isOnline={isOnline}
        onApplyCalorieGoal={onUpdateCalorieGoal}
        onImportMeals={(meals) => {
          meals.forEach((m) => {
            onAddMeal(
              m.title,
              m.mealKind,
              Math.max(1, m.calories || 100),
              {
                proteinG: m.proteinG > 0 ? m.proteinG : undefined,
                carbsG: m.carbsG > 0 ? m.carbsG : undefined,
                fatG: m.fatG > 0 ? m.fatG : undefined,
              }
            );
          });
        }}
        onImportRules={(rules) => {
          rules.forEach((r) => onAddRule(r.title, r.note));
        }}
      />

      {/* Meal Logger & Quick Meals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
            Log a meal
          </h2>

          <form onSubmit={handleMealSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Meal name (e.g. Dal & rice)"
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
                className="sm:col-span-2 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2 text-sm text-[var(--ink)]"
              />
              <select
                value={mealKind}
                onChange={(e) => setMealKind(e.target.value as MealKind)}
                className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)]"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input
                type="number"
                min={1}
                placeholder="kcal *"
                value={mealCals}
                onChange={(e) => setMealCals(e.target.value)}
                className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
              <input
                type="number"
                min={0}
                placeholder="Protein (g)"
                value={mealProtein}
                onChange={(e) => setMealProtein(e.target.value)}
                className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
              <input
                type="number"
                min={0}
                placeholder="Carbs (g)"
                value={mealCarbs}
                onChange={(e) => setMealCarbs(e.target.value)}
                className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
              <input
                type="number"
                min={0}
                placeholder="Fat (g)"
                value={mealFat}
                onChange={(e) => setMealFat(e.target.value)}
                className="rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={!mealTitle.trim() || !mealCals}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add meal</span>
            </button>
          </form>

          {/* Quick Add Presets */}
          <div className="space-y-2 border-t border-[var(--line)] pt-4">
            <div className="text-xs font-medium text-[var(--ink-muted)]">
              Quick balanced meals
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {QUICK_BALANCED_MEALS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() =>
                    onAddMeal(preset.title, preset.kind, preset.calories, {
                      proteinG: preset.proteinG,
                      carbsG: preset.carbsG,
                      fatG: preset.fatG,
                    })
                  }
                  className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-left text-xs hover:border-[var(--accent)] transition-colors cursor-pointer"
                >
                  <span className="truncate pr-2 font-medium text-[var(--ink)]">{preset.title}</span>
                  <span className="font-mono text-[var(--ink-muted)] tabular-nums shrink-0">
                    +{preset.calories}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Today's meals */}
          <div className="space-y-2 border-t border-[var(--line)] pt-4">
            <div className="text-xs font-medium text-[var(--ink-muted)]">
              Today&apos;s meals ({todayMeals.length})
            </div>
            {todayMeals.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-2">No meals logged yet today.</p>
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {todayMeals.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--ink)] truncate">{m.title}</div>
                      <div className="text-xs text-[var(--ink-muted)] capitalize">
                        {m.mealKind}
                        {(m.proteinG || m.carbsG || m.fatG) &&
                          ` · P ${m.proteinG ?? 0}g · C ${m.carbsG ?? 0}g · F ${m.fatG ?? 0}g`}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ink)]">
                        {m.calories} kcal
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteMeal(m.id)}
                        aria-label={`Remove ${m.title}`}
                        className="text-[var(--ink-muted)] hover:text-[#b91c1c] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Personal Diet Regulations & Safe Guidelines */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                My diet regulations
              </h2>
              <span className="font-mono text-xs tabular-nums text-[var(--accent)]">
                {rulesDone} / {dietRules.length} today
              </span>
            </div>

            <ul className="divide-y divide-[var(--line)]">
              {dietRules.map((rule) => {
                const checked = rule.checkedDates.includes(today);
                return (
                  <li key={rule.id} className="flex items-start justify-between gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {checked ? (
                        <CheckCircle2 className="w-4 h-4 text-[#0f766e] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
                      )}
                      <span className="min-w-0">
                        <span
                          className={`block text-sm font-medium ${
                            checked ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {rule.title}
                        </span>
                        {rule.note && (
                          <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                            {rule.note}
                          </span>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule.id)}
                      aria-label={`Delete rule ${rule.title}`}
                      className="text-[var(--ink-muted)] hover:text-[#b91c1c] p-1 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>

            <form onSubmit={handleRuleSubmit} className="space-y-2 border-t border-[var(--line)] pt-3">
              <input
                type="text"
                placeholder="Add a personal regulation…"
                value={newRuleTitle}
                onChange={(e) => setNewRuleTitle(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Optional reminder note"
                  value={newRuleNote}
                  onChange={(e) => setNewRuleNote(e.target.value)}
                  className="flex-1 min-w-0 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-1.5 text-xs text-[var(--ink)]"
                />
                <button
                  type="submit"
                  disabled={!newRuleTitle.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0f766e]" />
              <h3 className="font-display text-base font-semibold text-[var(--ink)]">
                Safe wellness regulations
              </h3>
            </div>
            <ul className="space-y-3">
              {CORE_REGULATIONS.map((reg) => (
                <li key={reg.title} className="space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--ink)]">{reg.title}</div>
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{reg.detail}</p>
                </li>
              ))}
            </ul>
            <p className="text-[11px] leading-relaxed text-[var(--ink-muted)] border-t border-[var(--line)] pt-3">
              General everyday nutrition guidance only — not medical advice. Consult a qualified doctor or registered dietitian for personalized dietary needs, medical conditions, or allergies.
            </p>
          </div>
        </section>
      </div>

      {/* Important AI Diet Advice & Medical Disclaimer */}
      <section
        role="note"
        aria-label="Medical and AI diet disclaimer"
        className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] p-5 sm:p-6 flex items-start gap-3.5"
      >
        <AlertTriangle className="w-5 h-5 text-[#b45309] shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <h3 className="font-display text-sm font-semibold text-[#78350f]">
            Important Notice: AI Diet Advice & Medical Guidance
          </h3>
          <p className="text-xs sm:text-[13px] leading-relaxed text-[#92400e]">
            All AI-generated diet suggestions, meal estimates, and receipt-scan interpretations in Roubuddy are provided for <strong>general wellness and informational purposes only</strong>. Following any AI diet advice is strictly at <strong>your own discretion and risk</strong> — AI can misread receipts, miss allergies, or overlook individual nutritional needs. If you need medical advice, diagnosis, treatment, or a personalized therapeutic diet plan, please consult a <strong>registered dietitian, physician, or other qualified and verified healthcare professional</strong>.
          </p>
        </div>
      </section>
    </div>
  );
}
