import { useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Droplets,
  Minus,
  Plus,
  RotateCcw,
  Timer,
  Armchair,
} from 'lucide-react';
import type { HydrationSittingSettings } from '../types';
import type { UiStrings } from '../data/languages';

interface HydrationSittingViewProps {
  waterCups: number;
  waterGoalCups: number;
  settings: HydrationSittingSettings;
  hydrationCountdownSec: number;
  sittingCountdownSec: number;
  ui: UiStrings;
  onUpdateWater: (delta: number) => void;
  onUpdateWaterGoal: (goal: number) => void;
  onUpdateSettings: (partial: Partial<HydrationSittingSettings>) => void;
  onLogStandBreak: () => void;
  onResetHydrationTimer: () => void;
  onResetSittingTimer: () => void;
  onTestAlert: (kind: 'hydration' | 'sitting') => void;
}

const STRETCH_CUES = [
  {
    title: 'Shoulder rolls & chest opener',
    detail: 'Stand tall, roll shoulders backward 8 times slowly, and take two deep breaths.',
  },
  {
    title: '20-20-20 eye & neck reset',
    detail: 'Look 20 feet away for 20 seconds and tilt each ear softly toward your shoulder.',
  },
  {
    title: 'Gentle standing calf raises',
    detail: 'Lift onto your toes 12 times holding a wall or desk lightly to wake up circulation.',
  },
  {
    title: 'Easy torso twist',
    detail: 'Place hands on hips and rotate smoothly left and right to loosen your mid-back.',
  },
];

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HydrationSittingView({
  waterCups,
  waterGoalCups,
  settings,
  hydrationCountdownSec,
  sittingCountdownSec,
  ui,
  onUpdateWater,
  onUpdateWaterGoal,
  onUpdateSettings,
  onLogStandBreak,
  onResetHydrationTimer,
  onResetSittingTimer,
  onTestAlert,
}: HydrationSittingViewProps) {
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  const waterPct = Math.min(100, Math.round((waterCups / Math.max(1, waterGoalCups)) * 100));
  const standPct = Math.min(
    100,
    Math.round((settings.standBreaksCount / Math.max(1, settings.standBreaksGoal)) * 100)
  );
  const activeCue = STRETCH_CUES[settings.standBreaksCount % STRETCH_CUES.length];

  const handleToggleBrowserNotifications = async () => {
    setNotifMsg(null);
    if (!('Notification' in window)) {
      setNotifMsg('Browser notifications are not supported on this device. In-app banners and chimes still work.');
      return;
    }
    if (settings.browserNotificationsEnabled) {
      onUpdateSettings({ browserNotificationsEnabled: false });
      return;
    }
    if (Notification.permission === 'granted') {
      onUpdateSettings({ browserNotificationsEnabled: true });
      setNotifMsg('Browser alerts enabled for hydration and sitting breaks.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === 'granted') {
        onUpdateSettings({ browserNotificationsEnabled: true });
        setNotifMsg('Browser alerts enabled for hydration and sitting breaks.');
      } else {
        setNotifMsg('Permission declined — in-app alert banners and gentle chimes remain active.');
      }
    } catch {
      setNotifMsg('Could not request notification permission. In-app alerts remain active.');
    }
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
            {ui.hydrationTitle}
          </h1>
          <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
            {ui.hydrationSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleBrowserNotifications}
          className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            settings.browserNotificationsEnabled
              ? 'border-[#0284c7] bg-[#f0f9ff] text-[#0369a1]'
              : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)]'
          }`}
        >
          {settings.browserNotificationsEnabled ? (
            <Bell className="w-3.5 h-3.5" />
          ) : (
            <BellOff className="w-3.5 h-3.5" />
          )}
          <span>
            {settings.browserNotificationsEnabled
              ? 'Device alerts on'
              : 'Enable device alerts'}
          </span>
        </button>
      </section>

      {notifMsg && (
        <div
          role="status"
          className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-2.5 text-xs text-[#1e3a8a]"
        >
          {notifMsg}
        </div>
      )}

      {/* Combined Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Hydration Tracker & Alert Card */}
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e0f2fe] text-[#0284c7]">
                  <Droplets className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                    Hydration tracker & alert
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {waterGoalCups} cups target ({(waterGoalCups * 0.25).toFixed(2)} L)
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink)] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={settings.hydrationAlertEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ hydrationAlertEnabled: e.target.checked })
                  }
                  className="rounded border-[var(--line)] accent-[#0284c7]"
                />
                <span>Alert on</span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-4xl font-semibold tabular-nums text-[var(--ink)]">
                  {waterCups}{' '}
                  <span className="text-base font-normal text-[var(--ink-muted)]">
                    / {waterGoalCups} cups
                  </span>
                </span>
                <span className="font-mono text-sm font-medium tabular-nums text-[#0284c7]">
                  {(waterCups * 0.25).toFixed(2)} L
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0284c7] transition-all duration-300"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
            </div>

            {/* Quick water buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateWater(1);
                  onResetHydrationTimer();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284c7] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#0369a1] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>1 cup (250 ml)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateWater(2);
                  onResetHydrationTimer();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Bottle (500 ml)</span>
              </button>
              <button
                type="button"
                aria-label="Remove one cup"
                onClick={() => onUpdateWater(-1)}
                className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>

            {/* Alert schedule */}
            <div className="grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-4">
              <label className="space-y-1">
                <span className="text-xs text-[var(--ink-muted)]">Remind every</span>
                <select
                  value={settings.hydrationIntervalMin}
                  onChange={(e) =>
                    onUpdateSettings({ hydrationIntervalMin: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] cursor-pointer"
                >
                  {[15, 30, 45, 60, 90, 120].map((m) => (
                    <option key={m} value={m}>
                      {m} minutes
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-[var(--ink-muted)]">Daily cup goal</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={waterGoalCups}
                  onChange={(e) =>
                    onUpdateWaterGoal(Math.max(1, Math.min(24, Number(e.target.value) || 8)))
                  }
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums text-[var(--ink)]"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Timer className="w-3.5 h-3.5 text-[#0284c7]" />
              <span>Next sip alert:</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
                {settings.hydrationAlertEnabled
                  ? formatCountdown(hydrationCountdownSec)
                  : 'Paused'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetHydrationTimer}
                aria-label="Reset hydration timer"
                className="rounded-md border border-[var(--line)] p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTestAlert('hydration')}
                className="rounded-md border border-[var(--line)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
              >
                Test alert
              </button>
            </div>
          </div>
        </section>

        {/* Sitting Alert & Stand-Up Break Card */}
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#fef3c7] text-[#b45309]">
                  <Armchair className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                    Sitting alert & stand breaks
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Take a quick posture reset before fatigue builds up.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink)] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={settings.sittingAlertEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ sittingAlertEnabled: e.target.checked })
                  }
                  className="rounded border-[var(--line)] accent-[#b45309]"
                />
                <span>Alert on</span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-4xl font-semibold tabular-nums text-[var(--ink)]">
                  {settings.standBreaksCount}{' '}
                  <span className="text-base font-normal text-[var(--ink-muted)]">
                    / {settings.standBreaksGoal} breaks
                  </span>
                </span>
                <span className="font-mono text-sm font-medium tabular-nums text-[#b45309]">
                  {standPct}%
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#b45309] transition-all duration-300"
                  style={{ width: `${standPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-lg bg-[var(--canvas)] border border-[var(--line)] px-4 py-3 space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#b45309]">
                Suggested 60-second reset
              </div>
              <div className="text-sm font-medium text-[var(--ink)]">{activeCue.title}</div>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{activeCue.detail}</p>
            </div>

            <button
              type="button"
              onClick={onLogStandBreak}
              className="inline-flex items-center gap-2 rounded-lg bg-[#b45309] px-4 py-2 text-sm font-medium text-white hover:bg-[#92400e] transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>I stood up & stretched</span>
            </button>

            <div className="grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-4">
              <label className="space-y-1">
                <span className="text-xs text-[var(--ink-muted)]">Stand alert every</span>
                <select
                  value={settings.sittingIntervalMin}
                  onChange={(e) =>
                    onUpdateSettings({ sittingIntervalMin: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] cursor-pointer"
                >
                  {[20, 30, 45, 50, 60, 90].map((m) => (
                    <option key={m} value={m}>
                      {m} minutes
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs text-[var(--ink-muted)]">Daily break goal</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={settings.standBreaksGoal}
                  onChange={(e) =>
                    onUpdateSettings({
                      standBreaksGoal: Math.max(1, Math.min(24, Number(e.target.value) || 8)),
                    })
                  }
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-2 text-sm tabular-nums text-[var(--ink)]"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Timer className="w-3.5 h-3.5 text-[#b45309]" />
              <span>Next stand alert:</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
                {settings.sittingAlertEnabled
                  ? formatCountdown(sittingCountdownSec)
                  : 'Paused'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetSittingTimer}
                aria-label="Reset sitting timer"
                className="rounded-md border border-[var(--line)] p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTestAlert('sitting')}
                className="rounded-md border border-[var(--line)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
              >
                Test alert
              </button>
            </div>
          </div>
        </section>
      </div>

      <p className="text-xs text-[var(--ink-muted)]">
        Alerts run smoothly in the background across all Roubuddy tabs while the app is open, with optional device notifications when permitted.
      </p>
    </div>
  );
}
