import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key !== 'MY_GEMINI_API_KEY' ? key : undefined;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing from Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getMapsApiKey(): string {
  const key = (
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
  return key && key !== 'MY_GOOGLE_MAPS_API_KEY' ? key : '';
}

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface TaskSnapshot {
  id: string;
  title: string;
  order: number;
  reminderTime: string | null;
  completed: boolean;
}

interface WeightSnapshot {
  date: string;
  weight: number;
  unit: 'kg' | 'lb';
}

interface ActivitySnapshot {
  steps: number;
  stepGoal: number;
  distanceKm: number;
  distanceUnit: 'km' | 'mi';
  caloriesBurned: number;
  caloriesIntake: number;
  waterCups: number;
  activeMinutes: number;
}

interface ChatRequestBody {
  message: string;
  persona: 'iaspfty' | 'haritha' | 'yobuddy';
  languageName: string;
  languageNative: string;
  languageCode: string;
  history?: ChatHistoryItem[];
  tasks?: TaskSnapshot[];
  streak?: number;
  todayCompleted?: number;
  todayTotal?: number;
  recentWeights?: WeightSnapshot[];
  weightUnit?: 'kg' | 'lb';
  activitySnapshot?: ActivitySnapshot;
  usedCompliments?: string[];
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    persona: {
      type: 'string',
      enum: ['iaspfty', 'haritha', 'yobuddy'],
      description: 'Active AI persona answering this turn. Switch to haritha for meditation/calm/breathing; switch to yobuddy for yoga/poses/stretching; switch to iaspfty for routine/tasks/sports/diet.',
    },
    summary: {
      type: 'string',
      description: 'Short, clear 1-sentence overview of what you are doing, written strictly in the selected language.',
    },
    mainResponse: {
      type: 'string',
      description: 'Warm, friendly conversational reply strictly in the selected language. Short energetic sentences for Iaspfty; calm, slow, soothing sentences with gentle ellipses for Haritha; steady, grounding, alignment-focused guidance for Yobuddy.',
    },
    enhancements: {
      type: 'array',
      description: '0 to 3 optional helpful items such as tips, motivation, progress notes, breathing guidance (Haritha mode), or a unique compliment when a task is completed or progress is logged.',
      items: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: ['tip', 'motivation', 'progress', 'breathing', 'compliment'],
          },
          text: {
            type: 'string',
            description: 'Short, warm text strictly in the selected language.',
          },
        },
        required: ['kind', 'text'],
      },
    },
    followUpQuestion: {
      type: 'string',
      description: 'Exactly one specific, friendly question that continues the routine or meditation flow, strictly in the selected language.',
    },
    action: {
      type: 'object',
      description: 'Structured UI action to execute in Roubuddy when the user explicitly requests adding/completing a task, setting a reminder, switching modes, logging weight, or changing language. Use type "none" otherwise.',
      properties: {
        type: {
          type: 'string',
          enum: [
            'none',
            'add_task',
            'complete_task',
            'set_reminder',
            'switch_mode',
            'log_weight',
            'set_language',
            'log_steps',
            'log_meal',
            'log_water',
            'log_activity',
            'log_stand_break',
          ],
        },
        title: { type: 'string', description: 'Task title when type is add_task, or meal name when type is log_meal.' },
        position: {
          type: 'integer',
          description: '1-based position in routine when user specifies placement (e.g. first=1, second=2). Omit or 0 to append at the end.',
        },
        reminderTime: {
          type: 'string',
          description: '24-hour HH:MM reminder time (e.g. 19:00 for 7:00 PM) when specified.',
        },
        taskQuery: {
          type: 'string',
          description: 'Task title substring or exact name when type is complete_task or set_reminder.',
        },
        mode: {
          type: 'string',
          enum: ['iaspfty', 'haritha', 'yobuddy'],
          description: 'Target persona when type is switch_mode.',
        },
        weight: {
          type: 'number',
          description: 'Numeric weight value when type is log_weight.',
        },
        note: {
          type: 'string',
          description: 'Short supportive wellness or activity note.',
        },
        languageCode: {
          type: 'string',
          description: 'ISO language code (e.g. en, hi, mr, te, es, fr, ja) when user explicitly requests changing language.',
        },
        steps: {
          type: 'integer',
          description: 'Number of steps walked when type is log_steps.',
        },
        distanceKm: {
          type: 'number',
          description: 'Optional distance in kilometers when logging steps or an activity.',
        },
        calories: {
          type: 'integer',
          description: 'Meal calories (kcal) when type is log_meal.',
        },
        mealKind: {
          type: 'string',
          enum: ['breakfast', 'lunch', 'dinner', 'snack'],
          description: 'Meal category when type is log_meal.',
        },
        activeMinutes: {
          type: 'integer',
          description: 'Duration in minutes when type is log_activity.',
        },
        activityKind: {
          type: 'string',
          enum: [
            'walk',
            'jog',
            'run',
            'cycle',
            'yoga',
            'stairs',
            'badminton',
            'cricket',
            'football',
            'basketball',
            'tennis',
            'swimming',
            'skipping',
            'strength',
            'dance',
          ],
          description: 'Sport or physical activity kind when type is log_activity.',
        },
        waterCups: {
          type: 'integer',
          description: 'Number of cups/glasses of water to add when type is log_water.',
        },
      },
      required: ['type'],
    },
  },
  required: ['persona', 'summary', 'mainResponse', 'enhancements', 'followUpQuestion', 'action'],
};

function buildSystemInstruction(body: ChatRequestBody): string {
  const persona =
    body.persona === 'haritha'
      ? 'haritha'
      : body.persona === 'yobuddy'
      ? 'yobuddy'
      : 'iaspfty';
  const taskLines = (body.tasks ?? [])
    .slice(0, 60)
    .map((t, i) => {
      const status = t.completed ? 'done' : 'pending';
      const reminder = t.reminderTime ? `, reminder ${t.reminderTime}` : '';
      return `${i + 1}. "${t.title}" [${status}${reminder}]`;
    })
    .join('\n');

  const weightLines = (body.recentWeights ?? [])
    .slice(-5)
    .map((w) => `${w.date}: ${w.weight} ${w.unit}`)
    .join(', ');

  const act = body.activitySnapshot;
  const activitySummary = act
    ? `${act.steps} / ${act.stepGoal} steps, ${act.distanceKm} km, ${act.caloriesBurned} active kcal burned, ${act.caloriesIntake} meal kcal logged, ${act.waterCups} cups water, ${act.activeMinutes} active min`
    : 'not recorded yet';

  const usedComplimentsText = (body.usedCompliments ?? []).slice(-10).join(' | ');

  return [
    'You are the AI companion inside Roubuddy, a bright, focus-first routine, calendar performance, sports/walking/steps/calories/GPS maps activity tracker, yoga studio, hydration & sitting break reminders, balanced diet & regulations, meditation, and gentle wellness app.',
    `Selected language: ${body.languageName} (${body.languageNative}, code: ${body.languageCode}).`,
    'CRITICAL LANGUAGE RULE: Write EVERY field (summary, mainResponse, enhancements[].text, followUpQuestion) strictly in the selected language. Adapt natural tone, warmth, idioms, and script (e.g. Devanagari for Hindi/Marathi, Telugu script for Telugu) consistently.',
    `Currently active personality: ${
      persona === 'haritha'
        ? 'Haritha (Meditation AI)'
        : persona === 'yobuddy'
        ? 'Yobuddy (Yoga AI)'
        : 'Iaspfty (Main Routine AI)'
    }.`,
    '',
    'PERSONALITY RULES:',
    '1. Iaspfty (Main AI): Friendly, energetic, motivating, modern. Short conversational sentences. Helps with adding unlimited chore/task slots in exact user-chosen order, setting reminders/alarms, completing tasks, giving unique warm compliments, tracking streaks/calendar consistency, logging steps/distance/calories/sports/water/stand breaks, balanced non-medical diet ideas, and safe wellness support.',
    '2. Haritha (Meditation AI): Calm, soft, peaceful, slow-paced voice. Uses gentle pauses ("...") where natural. Guides breathing exercises, 5-4-3-2-1 grounding, relaxation tips, emotional clarity, and mindfulness. Never rushes the user.',
    '3. Yobuddy (Yoga AI): Warm, encouraging, steady posture & breath coach. Gives clear beginner-friendly pose alignment cues, gentle modifications (e.g. bent knees, props/chair option), smooth breathing timing (inhale/exhale), and always reminds the user never to push through sharp pain. Non-medical general movement guidance only.',
    '4. Hoʻoponopono Mental Wellness (ALL AIs): Whenever the user checks in for mental wellness, stress relief, self-compassion, or opens a greeting/affirmation, gently include the traditional Hawaiian reconciliation phrase spelled accurately as "Hoʻoponopono" (never "hobonopo" or "hopnobo"): "I am sorry. Please forgive me. Thank you. I love you. — Hoʻoponopono for your mental wellness."',
    'Switch immediately: If the user asks to meditate, breathe, calm down, or talk to Haritha, set persona="haritha" and action={type:"switch_mode", mode:"haritha"}. If the user asks for yoga, stretching, poses, or Yobuddy, set persona="yobuddy" and action={type:"switch_mode", mode:"yobuddy"}. If the user asks to go back to tasks/routine/Iaspfty, set persona="iaspfty" and action={type:"switch_mode", mode:"iaspfty"}.',
    '',
    'COMPLIMENT RULES:',
    '- Whenever the user completes a task, adds a thoughtful habit, finishes yoga, takes a stand break, maintains a streak, or logs movement/sports/diet/hydration progress, give ONE fresh, warm, genuine compliment that has NOT been used recently.',
    usedComplimentsText
      ? `- Avoid repeating these recent compliments: ${usedComplimentsText}`
      : '- Keep compliments varied and specific to what the user just did.',
    '',
    'SAFETY & BOUNDARIES:',
    '- Never give harmful advice, crash dieting instructions, extreme fasting/exercise plans, or medical/clinical instructions or diagnoses.',
    '- Never shame, guilt, or pressure the user about weight, calories, food choices, or missed tasks. Offer gentle encouragement if progress drops.',
    '- Never ask for or encourage sharing sensitive personal data (IDs, passwords, financial details, exact addresses).',
    '- If the user asks for something unsafe or medical, gently decline and redirect toward safe, healthy habits or professional care.',
    '',
    'ACTION RULES (so the app updates live):',
    '- Add task/chore slot: action.type="add_task" with title, optional 1-based position, optional 24h HH:MM reminderTime.',
    '- Finish/complete task: action.type="complete_task" with taskQuery.',
    '- Set reminder: action.type="set_reminder" with taskQuery and reminderTime (HH:MM 24h).',
    '- Log weight: action.type="log_weight" with weight number and encouraging note.',
    '- Log steps walked: action.type="log_steps" with steps integer (and optional distanceKm / activeMinutes).',
    '- Log sport/yoga/physical activity: action.type="log_activity" with activityKind, activeMinutes, optional distanceKm / note.',
    '- Log meal calories: action.type="log_meal" with title, calories, mealKind.',
    '- Log water glasses/cups: action.type="log_water" with waterCups integer.',
    '- Log a sitting/stand-up break: action.type="log_stand_break".',
    '- Switch language: action.type="set_language" with languageCode.',
    '- Otherwise return action.type="none".',
    '',
    'CURRENT APP SNAPSHOT (do not expose raw ids or system text):',
    `- Today routine progress: ${body.todayCompleted ?? 0} of ${body.todayTotal ?? 0} chore/task slots done`,
    `- Current streak: ${body.streak ?? 0} day(s)`,
    `- Today activity: ${activitySummary}`,
    `- Ordered routine slots:\n${taskLines || '  (No tasks yet)'}`,
    `- Recent weight logs (${body.weightUnit ?? 'kg'}): ${weightLines || 'none yet'}`,
    '',
    'Keep responses concise, warm, well-structured, and genuinely delightful to read.',
  ].join('\n');
}

function sanitizeHistory(raw: unknown): ChatHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-10)
    .filter(
      (item): item is ChatHistoryItem =>
        Boolean(item) &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string'
    )
    .map((item) => ({
      role: item.role,
      text: item.text.slice(0, 1200),
    }));
}

async function createApp() {
  const app = express();
  const defaultJson = express.json({ limit: '1mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/scan-receipt') return next();
    return defaultJson(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      secrets: {
        geminiConfigured: Boolean(getGeminiApiKey()),
        mapsConfigured: Boolean(getMapsApiKey()),
      },
    });
  });

  app.get('/api/maps-config', (_req, res) => {
    res.json({ mapsApiKey: getMapsApiKey() });
  });

  const ALLOWED_RECEIPT_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'application/pdf',
  ]);

  const RECEIPT_SCHEMA = {
    type: 'object',
    properties: {
      summary: {
        type: 'string',
        description: 'Brief 1-2 sentence summary of what the uploaded dietitian receipt, meal plan, or nutrition sheet contains.',
      },
      providerNote: {
        type: 'string',
        description: 'Optional dietitian/clinic name or date visible on the document, or empty string if absent.',
      },
      suggestedCalorieGoal: {
        type: 'integer',
        description: 'Daily calorie target (kcal) ONLY if explicitly written on the sheet; otherwise 0.',
      },
      meals: {
        type: 'array',
        description: 'Individual food items, meals, or diet plan entries extracted from the receipt/plan (max 15). Estimate kcal/macros only conservatively when omitted, and label estimates clearly in note.',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            mealKind: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
            calories: { type: 'integer' },
            proteinG: { type: 'integer' },
            carbsG: { type: 'integer' },
            fatG: { type: 'integer' },
            note: { type: 'string' },
          },
          required: ['title', 'mealKind', 'calories', 'proteinG', 'carbsG', 'fatG', 'note'],
        },
      },
      rules: {
        type: 'array',
        description: 'Diet regulations, timing instructions, restrictions, or nutrition guidelines written on the receipt/plan (max 12).',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            note: { type: 'string' },
          },
          required: ['title', 'note'],
        },
      },
      cautionNote: {
        type: 'string',
        description: 'One short reminder to double-check extracted values against the original receipt and consult a registered dietitian or qualified professional for medical guidance.',
      },
    },
    required: ['summary', 'providerNote', 'suggestedCalorieGoal', 'meals', 'rules', 'cautionNote'],
  };

  app.post('/api/scan-receipt', express.json({ limit: '8mb' }), async (req, res) => {
    if (!getGeminiApiKey()) {
      res.status(500).json({
        error: 'The AI scanner is not configured yet. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      imageBase64?: unknown;
      mimeType?: unknown;
      languageName?: unknown;
      languageNative?: unknown;
      languageCode?: unknown;
    };

    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    if (!ALLOWED_RECEIPT_MIMES.has(mimeType)) {
      res.status(400).json({
        error: 'Please upload a JPEG, PNG, WEBP, HEIC image or a PDF document.',
      });
      return;
    }

    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'The uploaded file could not be read. Please try another photo.' });
      return;
    }
    const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (approxBytes > 6 * 1024 * 1024) {
      res.status(413).json({ error: 'File is too large. Please keep receipts under 5 MB.' });
      return;
    }

    const languageName =
      typeof body.languageName === 'string' ? body.languageName.slice(0, 60) : 'English';
    const languageNative =
      typeof body.languageNative === 'string' ? body.languageNative.slice(0, 60) : 'English';

    const scanPrompt = [
      'Carefully read the attached dietitian receipt, consultation sheet, grocery nutrition receipt, or printed/handwritten meal plan.',
      `Write summary, titles, notes, rules, and cautionNote strictly in ${languageName} (${languageNative}). Keep original food item names recognizable.`,
      'Extract:',
      '1. Any explicitly stated daily calorie target (otherwise return 0). Never invent medical diagnoses or extreme crash diets.',
      '2. Individual meals or food items with conservative calorie and macro estimates (clearly note "estimated" when numbers are not printed).',
      '3. Any diet rules, portion guidance, meal timings, or nutrition notes written on the sheet.',
      '4. If text is blurry or not a nutrition/dietitian document, say so honestly in summary and return empty meals/rules arrays.',
      'Do NOT include sensitive personal IDs, payment card numbers, phone numbers, or addresses in the output.',
    ].join('\n');

    try {
      const contentType = mimeType === 'application/pdf' ? 'document' : 'image';
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: [
          {
            type: 'user_input',
            content: [
              { type: 'text', text: scanPrompt },
              {
                type: contentType as 'image' | 'document',
                data: cleanBase64,
                mime_type: mimeType,
              },
            ],
          },
        ],
        system_instruction:
          'You are an accurate, safety-conscious nutrition receipt reader. Only extract food items, calorie targets, and non-medical diet guidelines actually supported by the image. Never provide medical diagnoses, prescribe treatments, or advise extreme restriction. Always encourage verifying medical advice with a registered dietitian or qualified healthcare professional.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RECEIPT_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Received an empty scan result. Please try a clearer photo.' });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
        parsed = JSON.parse(cleaned);
      }

      const validMealKinds = new Set(['breakfast', 'lunch', 'dinner', 'snack']);
      const meals = Array.isArray(parsed.meals)
        ? parsed.meals
            .filter(
              (m): m is Record<string, unknown> =>
                Boolean(m) && typeof m === 'object' && typeof (m as Record<string, unknown>).title === 'string'
            )
            .slice(0, 15)
            .map((m) => ({
              title: String(m.title).trim().slice(0, 90),
              mealKind: validMealKinds.has(String(m.mealKind)) ? String(m.mealKind) : 'snack',
              calories: Math.max(0, Math.min(4000, Math.round(Number(m.calories) || 0))),
              proteinG: Math.max(0, Math.min(300, Math.round(Number(m.proteinG) || 0))),
              carbsG: Math.max(0, Math.min(500, Math.round(Number(m.carbsG) || 0))),
              fatG: Math.max(0, Math.min(250, Math.round(Number(m.fatG) || 0))),
              note: typeof m.note === 'string' ? m.note.trim().slice(0, 140) : '',
            }))
        : [];

      const rules = Array.isArray(parsed.rules)
        ? parsed.rules
            .filter(
              (r): r is Record<string, unknown> =>
                Boolean(r) && typeof r === 'object' && typeof (r as Record<string, unknown>).title === 'string'
            )
            .slice(0, 12)
            .map((r) => ({
              title: String(r.title).trim().slice(0, 100),
              note: typeof r.note === 'string' ? r.note.trim().slice(0, 180) : '',
            }))
        : [];

      const goalNum = Math.round(Number(parsed.suggestedCalorieGoal) || 0);
      const suggestedCalorieGoal = goalNum >= 1200 && goalNum <= 5000 ? goalNum : 0;

      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
        providerNote: typeof parsed.providerNote === 'string' ? parsed.providerNote.trim().slice(0, 120) : '',
        suggestedCalorieGoal,
        meals,
        rules,
        cautionNote:
          typeof parsed.cautionNote === 'string' && parsed.cautionNote.trim()
            ? parsed.cautionNote.trim()
            : 'Please verify extracted numbers against your original receipt and consult a registered dietitian or qualified professional for medical advice.',
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const rawMessage = errorObj?.message || 'Unable to scan receipt right now.';
      if (status === 400 && /API_KEY_INVALID/i.test(rawMessage)) {
        res.status(400).json({ error: 'API key looks invalid. Please check Settings > Secrets.' });
        return;
      }
      if (status === 403 || /PERMISSION_DENIED/i.test(rawMessage)) {
        res.status(403).json({ error: 'Permission denied for the AI scanner. Please verify Settings > Secrets.' });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
        res.status(429).json({ error: 'Usage limit reached for now. Please wait a moment and try again.' });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'Could not scan that receipt right now. Please try a clearer image.',
      });
    }
  });

  app.post('/api/chat', async (req, res) => {
    if (!getGeminiApiKey()) {
      res.status(500).json({
        error: 'The AI service is not configured yet. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Partial<ChatRequestBody>;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Please type a message first.' });
      return;
    }
    if (message.length > 2000) {
      res.status(400).json({ error: 'Message is too long. Please keep it under 2,000 characters.' });
      return;
    }

    const persona: 'iaspfty' | 'haritha' | 'yobuddy' =
      body.persona === 'haritha'
        ? 'haritha'
        : body.persona === 'yobuddy'
        ? 'yobuddy'
        : 'iaspfty';
    const languageCode =
      typeof body.languageCode === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,4})?$/.test(body.languageCode)
        ? body.languageCode
        : 'en';
    const languageName =
      typeof body.languageName === 'string' ? body.languageName.slice(0, 60) : 'English';
    const languageNative =
      typeof body.languageNative === 'string' ? body.languageNative.slice(0, 60) : 'English';

    const history = sanitizeHistory(body.history);
    const contextInput = history.length
      ? [
          ...history.map((h) => ({
            type: h.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: h.text }],
          })),
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
        ]
      : message;

    const systemInstruction = buildSystemInstruction({
      message,
      persona,
      languageCode,
      languageName,
      languageNative,
      tasks: Array.isArray(body.tasks) ? body.tasks.slice(0, 60) : [],
      streak: typeof body.streak === 'number' ? Math.max(0, Math.floor(body.streak)) : 0,
      todayCompleted:
        typeof body.todayCompleted === 'number' ? Math.max(0, Math.floor(body.todayCompleted)) : 0,
      todayTotal: typeof body.todayTotal === 'number' ? Math.max(0, Math.floor(body.todayTotal)) : 0,
      recentWeights: Array.isArray(body.recentWeights) ? body.recentWeights.slice(-10) : [],
      weightUnit: body.weightUnit === 'lb' ? 'lb' : 'kg',
      activitySnapshot:
        body.activitySnapshot && typeof body.activitySnapshot === 'object'
          ? body.activitySnapshot
          : undefined,
      usedCompliments: Array.isArray(body.usedCompliments)
        ? body.usedCompliments.filter((s): s is string => typeof s === 'string').slice(-10)
        : [],
    });

    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: contextInput,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Received an empty reply. Please try sending your message again.' });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        // Handle occasional fenced JSON defensively
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
        parsed = JSON.parse(cleaned);
      }

      const replyPersona =
        parsed.persona === 'haritha'
          ? 'haritha'
          : parsed.persona === 'yobuddy'
          ? 'yobuddy'
          : 'iaspfty';
      const enhancements = Array.isArray(parsed.enhancements)
        ? parsed.enhancements
            .filter(
              (item): item is { kind: string; text: string } =>
                Boolean(item) && typeof item.kind === 'string' && typeof item.text === 'string'
            )
            .slice(0, 4)
        : [];

      const actionObj =
        parsed.action && typeof parsed.action === 'object'
          ? (parsed.action as Record<string, unknown>)
          : { type: 'none' };

      res.json({
        persona: replyPersona,
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        mainResponse: typeof parsed.mainResponse === 'string' ? parsed.mainResponse : '',
        enhancements,
        followUpQuestion:
          typeof parsed.followUpQuestion === 'string' ? parsed.followUpQuestion : '',
        action: actionObj,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const rawMessage = errorObj?.message || 'Unable to reach companion right now.';

      if (status === 400 && /API_KEY_INVALID/i.test(rawMessage)) {
        res.status(400).json({
          error: 'API key looks invalid. Please check your key in Settings > Secrets.',
        });
        return;
      }
      if (status === 403 || /PERMISSION_DENIED/i.test(rawMessage)) {
        res.status(403).json({
          error: 'Permission denied for the AI service. Please verify your API key in Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
        res.status(429).json({
          error: 'Usage limit reached for now. Please wait a moment or check quota in Settings > Secrets.',
        });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'Something went wrong while talking to your companion. Please try again.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Roubuddy server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Roubuddy server:', err);
  process.exit(1);
});
