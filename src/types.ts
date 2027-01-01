export type PersonaId = 'iaspfty' | 'haritha' | 'yobuddy';

export type NavTab =
  | 'routine'
  | 'calendar'
  | 'activity'
  | 'yoga'
  | 'hydration'
  | 'diet'
  | 'meditation'
  | 'wellness';

export type WeightUnit = 'kg' | 'lb';

export type DistanceUnit = 'km' | 'mi';

export type DietGoalStyle = 'balanced' | 'light_trim' | 'protein_focus' | 'plant_forward';

export type ActivityKind =
  | 'walk'
  | 'jog'
  | 'run'
  | 'cycle'
  | 'yoga'
  | 'stairs'
  | 'badminton'
  | 'cricket'
  | 'football'
  | 'basketball'
  | 'tennis'
  | 'swimming'
  | 'skipping'
  | 'strength'
  | 'dance';

export type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface ActivityLogEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  kind: ActivityKind;
  steps: number;
  distanceKm: number;
  caloriesBurned: number;
  activeMinutes: number;
  note: string;
  createdAt: string;
}

export interface MealEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  title: string;
  mealKind: MealKind;
  calories: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  createdAt: string;
}

export interface DailyActivityRecord {
  date: string; // "YYYY-MM-DD"
  steps: number;
  distanceKm: number;
  caloriesBurned: number;
  activeMinutes: number;
  waterCups: number;
}

export interface ActivitySettings {
  stepGoal: number;
  activeCalorieGoal: number;
  calorieIntakeGoal: number;
  waterGoalCups: number;
  strideCm: number;
  distanceUnit: DistanceUnit;
}

export interface HydrationSittingSettings {
  hydrationAlertEnabled: boolean;
  hydrationIntervalMin: number;
  sittingAlertEnabled: boolean;
  sittingIntervalMin: number;
  standBreaksGoal: number;
  standBreaksDate: string; // "YYYY-MM-DD"
  standBreaksCount: number;
  browserNotificationsEnabled: boolean;
}

export interface DietRule {
  id: string;
  title: string;
  note: string;
  checkedDates: string[];
}

export interface DietSettings {
  goalStyle: DietGoalStyle;
  proteinGoalG: number;
  carbsGoalG: number;
  fatGoalG: number;
}

export interface RoutineTask {
  id: string;
  title: string;
  order: number;
  reminderTime: string | null; // 24h "HH:MM"
  completedDates: string[]; // "YYYY-MM-DD"
  createdAt: string;
}

export interface DayRecord {
  date: string; // "YYYY-MM-DD"
  completedCount: number;
  totalCount: number;
}

export interface WeightEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  weight: number;
  unit: WeightUnit;
  note: string;
}

export interface WellnessHabit {
  id: string;
  label: string;
  description: string;
  completedDates: string[];
}

export interface ChatEnhancement {
  kind: 'tip' | 'motivation' | 'progress' | 'breathing' | 'compliment';
  text: string;
}

export interface ChatAction {
  type:
    | 'none'
    | 'add_task'
    | 'complete_task'
    | 'set_reminder'
    | 'switch_mode'
    | 'log_weight'
    | 'set_language'
    | 'log_steps'
    | 'log_meal'
    | 'log_water'
    | 'log_activity'
    | 'log_stand_break';
  title?: string;
  position?: number;
  reminderTime?: string;
  taskQuery?: string;
  mode?: PersonaId;
  weight?: number;
  note?: string;
  languageCode?: string;
  steps?: number;
  distanceKm?: number;
  calories?: number;
  activeMinutes?: number;
  activityKind?: ActivityKind;
  mealKind?: MealKind;
  waterCups?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  persona: PersonaId;
  text?: string;
  summary?: string;
  mainResponse?: string;
  enhancements?: ChatEnhancement[];
  followUpQuestion?: string;
  actionNotice?: string;
  createdAt: string;
  isError?: boolean;
}

export interface AppState {
  tasks: RoutineTask[];
  dayHistory: Record<string, DayRecord>;
  weights: WeightEntry[];
  habits: WellnessHabit[];
  weightUnit: WeightUnit;
  goalWeight: number | null;
  activityHistory: Record<string, DailyActivityRecord>;
  activityLogs: ActivityLogEntry[];
  mealLogs: MealEntry[];
  activitySettings: ActivitySettings;
  hydrationSitting: HydrationSittingSettings;
  dietRules: DietRule[];
  dietSettings: DietSettings;
  languageCode: string;
  activePersona: PersonaId;
  soundEnabled: boolean;
  messages: ChatMessage[];
  usedCompliments: string[];
  firedReminders: string[]; // "YYYY-MM-DD|taskId|HH:MM"
}

export interface LanguageOption {
  code: string;
  name: string;
  native: string;
  region: string;
  dir?: 'rtl' | 'ltr';
  pinned?: boolean;
}
