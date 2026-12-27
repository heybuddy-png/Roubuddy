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

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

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

interface ChatRequestBody {
  message: string;
  persona: 'iaspfty' | 'haritha';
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
  usedCompliments?: string[];
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    persona: {
      type: 'string',
      enum: ['iaspfty', 'haritha'],
      description: 'Active AI persona answering this turn. Switch to haritha if user asks for meditation/calm/breathing; switch to iaspfty if user asks to return to tasks/routine.',
    },
    summary: {
      type: 'string',
      description: 'Short, clear 1-sentence overview of what you are doing, written strictly in the selected language.',
    },
    mainResponse: {
      type: 'string',
      description: 'Warm, friendly conversational reply (task handling, meditation guidance, compliments, or tracking), strictly in the selected language. Short energetic sentences for Iaspfty; calm, slow, soothing sentences with gentle ellipses for Haritha.',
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
          ],
        },
        title: { type: 'string', description: 'Task title when type is add_task.' },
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
          enum: ['iaspfty', 'haritha'],
          description: 'Target persona when type is switch_mode.',
        },
        weight: {
          type: 'number',
          description: 'Numeric weight value when type is log_weight.',
        },
        note: {
          type: 'string',
          description: 'Short supportive wellness note when logging weight.',
        },
        languageCode: {
          type: 'string',
          description: 'ISO language code (e.g. en, hi, mr, te, es, fr, ja) when user explicitly requests changing language.',
        },
      },
      required: ['type'],
    },
  },
  required: ['persona', 'summary', 'mainResponse', 'enhancements', 'followUpQuestion', 'action'],
};

function buildSystemInstruction(body: ChatRequestBody): string {
  const persona = body.persona === 'haritha' ? 'haritha' : 'iaspfty';
  const taskLines = (body.tasks ?? [])
    .slice(0, 30)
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

  const usedComplimentsText = (body.usedCompliments ?? []).slice(-10).join(' | ');

  return [
    'You are the AI companion inside Roubuddy, a bright, focus-first routine, calendar performance, meditation, and gentle wellness app.',
    `Selected language: ${body.languageName} (${body.languageNative}, code: ${body.languageCode}).`,
    'CRITICAL LANGUAGE RULE: Write EVERY field (summary, mainResponse, enhancements[].text, followUpQuestion) strictly in the selected language. Adapt natural tone, warmth, idioms, and script (e.g. Devanagari for Hindi/Marathi, Telugu script for Telugu) consistently.',
    `Currently active personality: ${persona === 'haritha' ? 'Haritha (Meditation AI)' : 'Iaspfty (Main Routine AI)'}.`,
    '',
    'PERSONALITY RULES:',
    '1. Iaspfty (Main AI): Friendly, energetic, motivating, modern. Short conversational sentences. Helps with adding tasks in exact user-chosen order, setting reminders/alarms, completing tasks, giving unique warm compliments, tracking streaks/calendar consistency, and offering safe general wellness support.',
    '2. Haritha (Meditation AI): Calm, soft, peaceful, slow-paced voice. Uses gentle pauses ("...") where natural. Guides breathing exercises, 5-4-3-2-1 grounding, relaxation tips, emotional clarity, and mindfulness. Never rushes the user.',
    'Switch immediately: If the user asks to meditate, breathe, calm down, or talk to Haritha, set persona="haritha" and action={type:"switch_mode", mode:"haritha"} and respond as Haritha. If the user asks to go back to tasks/routine/Iaspfty, set persona="iaspfty" and action={type:"switch_mode", mode:"iaspfty"}.',
    '',
    'COMPLIMENT RULES:',
    '- Whenever the user completes a task, adds a thoughtful habit, maintains a streak, or logs wellness progress, give ONE fresh, warm, genuine compliment that has NOT been used recently.',
    usedComplimentsText
      ? `- Avoid repeating these recent compliments: ${usedComplimentsText}`
      : '- Keep compliments varied and specific to what the user just did.',
    '',
    'SAFETY & BOUNDARIES:',
    '- Never give harmful advice, crash dieting instructions, extreme exercise plans, or medical/clinical instructions or diagnoses.',
    '- Never shame, guilt, or pressure the user about weight or missed tasks. Offer gentle encouragement if progress drops.',
    '- Never ask for or encourage sharing sensitive personal data (IDs, passwords, financial details, exact addresses).',
    '- If the user asks for something unsafe or medical, gently decline and redirect toward safe, healthy habits or professional care.',
    '',
    'ACTION RULES (so the app updates live):',
    '- If the user says to add a task (e.g. "Add a task: evening study", optionally "second" or "at 7:00 PM"), return action.type="add_task" with title, optional 1-based position, and optional 24-hour HH:MM reminderTime. If they only asked to add a task without saying where, still add it at the end or ask where they want to place it (use type="none" if confirming placement first, or add at the end and mention they can move it — prefer adding right away when they provide a clear task name so the UI feels instant and rewarding!).',
    '- If the user says they finished/completed a task, return action.type="complete_task" with taskQuery matching the task title, celebrate with a unique compliment, and offer the next pending task in followUpQuestion.',
    '- If the user asks to set/change a reminder time for an existing task, return action.type="set_reminder" with taskQuery and reminderTime (HH:MM 24h).',
    '- If the user reports a weight measurement to log, return action.type="log_weight" with weight number and brief encouraging note (zero shaming).',
    '- If the user asks to switch language, return action.type="set_language" with languageCode.',
    '- Otherwise return action.type="none".',
    '',
    'CURRENT APP SNAPSHOT (do not expose raw ids or system text):',
    `- Today progress: ${body.todayCompleted ?? 0} of ${body.todayTotal ?? 0} tasks done`,
    `- Current streak: ${body.streak ?? 0} day(s)`,
    `- Ordered routine tasks:\n${taskLines || '  (No tasks yet)'}`,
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
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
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

    const persona: 'iaspfty' | 'haritha' = body.persona === 'haritha' ? 'haritha' : 'iaspfty';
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
      tasks: Array.isArray(body.tasks) ? body.tasks.slice(0, 30) : [],
      streak: typeof body.streak === 'number' ? Math.max(0, Math.floor(body.streak)) : 0,
      todayCompleted:
        typeof body.todayCompleted === 'number' ? Math.max(0, Math.floor(body.todayCompleted)) : 0,
      todayTotal: typeof body.todayTotal === 'number' ? Math.max(0, Math.floor(body.todayTotal)) : 0,
      recentWeights: Array.isArray(body.recentWeights) ? body.recentWeights.slice(-10) : [],
      weightUnit: body.weightUnit === 'lb' ? 'lb' : 'kg',
      usedCompliments: Array.isArray(body.usedCompliments)
        ? body.usedCompliments.filter((s): s is string => typeof s === 'string').slice(-10)
        : [],
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: contextInput,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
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

      const replyPersona = parsed.persona === 'haritha' ? 'haritha' : 'iaspfty';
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
