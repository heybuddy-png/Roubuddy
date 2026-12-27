export type PersonaId = 'iaspfty' | 'haritha';

export type NavTab = 'routine' | 'calendar' | 'meditation' | 'wellness';

export type WeightUnit = 'kg' | 'lb';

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
    | 'set_language';
  title?: string;
  position?: number;
  reminderTime?: string;
  taskQuery?: string;
  mode?: PersonaId;
  weight?: number;
  note?: string;
  languageCode?: string;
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
