import { useState } from 'react';
import {
  BatteryCharging,
  Bluetooth,
  CheckCircle2,
  Download,
  HeartPulse,
  Loader2,
  Smartphone,
  Trash2,
  Watch,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { ConnectedDeviceState, PairedDeviceMeta } from '../hooks/useBluetoothDevices';

interface ConnectModalProps {
  open: boolean;
  initialTab?: 'devices' | 'offline';
  onClose: () => void;
  // Bluetooth props
  btSupported: boolean;
  btConnecting: boolean;
  connectedDevice: ConnectedDeviceState | null;
  pairedHistory: PairedDeviceMeta[];
  btError: string | null;
  onConnectBt: (mode: 'heart_rate' | 'all') => void;
  onDisconnectBt: () => void;
  onForgetDevice: (id: string) => void;
  // Offline & Install props
  isOnline: boolean;
  swSupported: boolean;
  offlineCaching: boolean;
  offlineSavedAt: string | null;
  offlineError: string | null;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onCacheOffline: () => Promise<boolean>;
  onInstallApp: () => Promise<boolean>;
}

export function ConnectModal({
  open,
  initialTab = 'devices',
  onClose,
  btSupported,
  btConnecting,
  connectedDevice,
  pairedHistory,
  btError,
  onConnectBt,
  onDisconnectBt,
  onForgetDevice,
  isOnline,
  swSupported,
  offlineCaching,
  offlineSavedAt,
  offlineError,
  isInstallable,
  isInstalled,
  isIOS,
  onCacheOffline,
  onInstallApp,
}: ConnectModalProps) {
  const [tab, setTab] = useState<'devices' | 'offline'>(initialTab);
  const [justSaved, setJustSaved] = useState(false);

  if (!open) return null;

  const handleSaveOffline = async () => {
    const ok = await onCacheOffline();
    if (ok) {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 3500);
    }
  };

  const formattedSavedAt = offlineSavedAt
    ? new Date(offlineSavedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131b2e]/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Devices and offline access"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[var(--surface-muted)] flex items-center justify-center text-[var(--accent)]">
              {tab === 'devices' ? <Bluetooth className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--ink)]">
                Connect & Offline Access
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Pair Bluetooth watches, sensors, and keep Roubuddy ready offline.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 pt-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--surface-muted)] p-1">
            <button
              type="button"
              onClick={() => setTab('devices')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'devices'
                  ? 'bg-white text-[var(--ink)] shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Watch className="w-3.5 h-3.5" />
              <span>Bluetooth & Watches</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('offline')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'offline'
                  ? 'bg-white text-[var(--ink)] shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>Offline & Install</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {tab === 'devices' ? (
            <>
              {/* Active Connected Device Card */}
              {connectedDevice ? (
                <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#1d4ed8]">Connected live</div>
                      <div className="font-display text-base font-semibold text-[#131b2e] truncate">
                        {connectedDevice.name}
                      </div>
                      {(connectedDevice.manufacturer || connectedDevice.model) && (
                        <div className="text-xs text-[#475569]">
                          {[connectedDevice.manufacturer, connectedDevice.model]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onDisconnectBt}
                      className="rounded-lg border border-[#bfdbfe] bg-white px-3 py-1.5 text-xs font-medium text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer shrink-0"
                    >
                      Disconnect
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#bfdbfe]/60">
                    <div className="flex items-center gap-2">
                      <HeartPulse className="w-4 h-4 text-[#dc2626] shrink-0" />
                      <div>
                        <div className="text-[11px] text-[#475569]">Heart rate</div>
                        <div className="font-mono text-sm font-semibold tabular-nums text-[#131b2e]">
                          {connectedDevice.heartRateBpm !== null
                            ? `${connectedDevice.heartRateBpm} bpm`
                            : 'Waiting…'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <BatteryCharging className="w-4 h-4 text-[#059669] shrink-0" />
                      <div>
                        <div className="text-[11px] text-[#475569]">Battery</div>
                        <div className="font-mono text-sm font-semibold tabular-nums text-[#131b2e]">
                          {connectedDevice.batteryPct !== null
                            ? `${connectedDevice.batteryPct}%`
                            : 'Not reported'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--canvas)] p-4 text-xs leading-relaxed text-[var(--ink-muted)]">
                  No watch or Bluetooth device connected yet. Turn on Bluetooth on your watch, fitness band, heart-rate strap, or smart accessory, then pair below.
                </div>
              )}

              {/* Pair Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={btConnecting}
                  onClick={() => onConnectBt('heart_rate')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {btConnecting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Watch className="w-4 h-4" />
                  )}
                  <span>Connect watch / HR</span>
                </button>
                <button
                  type="button"
                  disabled={btConnecting}
                  onClick={() => onConnectBt('all')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-4 py-2.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Bluetooth className="w-4 h-4 text-[var(--accent)]" />
                  <span>Scan all Bluetooth</span>
                </button>
              </div>

              {!btSupported && (
                <p className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-xs leading-relaxed text-[#92400e]">
                  This browser does not expose Web Bluetooth directly (common on iOS Safari or restricted preview frames). Open Roubuddy in Chrome or Edge on Android or desktop over HTTPS to pair real watches and sensors.
                </p>
              )}

              {btError && (
                <p className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs leading-relaxed text-[#991b1b]">
                  {btError}
                </p>
              )}

              {/* Paired Device History */}
              {pairedHistory.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--line)]">
                  <h3 className="text-xs font-semibold text-[var(--ink-muted)]">
                    Previously paired on this device
                  </h3>
                  <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--canvas)]">
                    {pairedHistory.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--ink)] truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            {item.kind === 'heart_rate' ? 'Heart-rate capable' : 'Bluetooth device'} ·{' '}
                            {new Date(item.lastConnectedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onForgetDevice(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="rounded p-1 text-[var(--ink-muted)] hover:bg-[#fee2e2] hover:text-[#b91c1c] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                Bluetooth connections stay strictly between your browser and your device. Supported profiles include standard Heart Rate (0x180D), Battery (0x180F), and Device Information (0x180A). Some proprietary watches only share step counts with their vendor companion app.
              </p>
            </>
          ) : (
            <>
              {/* Online / Offline Status Card */}
              <div
                className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${
                  isOnline
                    ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#14532d]'
                    : 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {isOnline ? <Wifi className="w-5 h-5 shrink-0" /> : <WifiOff className="w-5 h-5 shrink-0" />}
                  <div>
                    <div className="text-sm font-semibold">
                      {isOnline ? 'Connected online' : 'Offline mode active'}
                    </div>
                    <div className="text-xs opacity-85">
                      {isOnline
                        ? 'AI chat and live maps are ready. Save files below for offline travel.'
                        : 'Routines, calendar, yoga timer, diet logs, water alerts, music, and Hoʻoponopono work offline.'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Offline Cache Control */}
              <div className="rounded-xl border border-[var(--line)] bg-[var(--canvas)] p-4 space-y-3">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[var(--ink)]">
                    Save Roubuddy for offline access
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    Caches the app shell, companion avatars, icons, and fonts on this device so Roubuddy opens even without Wi-Fi or mobile data. Your tasks, logs, and uploaded songs are already stored locally.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={offlineCaching || !swSupported}
                    onClick={handleSaveOffline}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
                  >
                    {offlineCaching ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : justSaved ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>
                      {offlineCaching
                        ? 'Saving…'
                        : justSaved
                        ? 'Saved for offline'
                        : 'Save app for offline'}
                    </span>
                  </button>
                  {formattedSavedAt && (
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      Last saved: {formattedSavedAt}
                    </span>
                  )}
                </div>
                {offlineError && (
                  <p className="text-xs text-[#991b1b]">{offlineError}</p>
                )}
              </div>

              {/* Install as PWA */}
              <div className="rounded-xl border border-[var(--line)] bg-[var(--canvas)] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                  <Smartphone className="w-4 h-4 text-[var(--accent)]" />
                  <span>Install app on your device</span>
                </div>
                {isInstalled ? (
                  <p className="text-xs text-[#15803d] font-medium">
                    RouBuddy is already installed on this device.
                  </p>
                ) : isInstallable ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[var(--ink-muted)]">
                      Install RouBuddy to your home screen or desktop for faster launch and reliable offline access.
                    </p>
                    <button
                      type="button"
                      onClick={onInstallApp}
                      className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-white px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[var(--accent)]" />
                      <span>Install RouBuddy</span>
                    </button>
                  </div>
                ) : isIOS ? (
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    On iPhone or iPad Safari: tap the <strong>Share</strong> button in the browser bar, then choose <strong>Add to Home Screen</strong>.
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    Open your browser menu and select <strong>Install app</strong> or <strong>Add to Home Screen</strong> to keep RouBuddy ready like a native app.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-1.5 text-xs text-[var(--ink-muted)]">
                <div className="font-semibold text-[var(--ink)]">What works offline</div>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Routine slots, order changes, completions, and reminders</li>
                  <li>Calendar history, streaks, and daily hydration/sitting timers</li>
                  <li>Yoga studio flows, breathing timer, and uploaded walking/yoga/meditation songs</li>
                  <li>Diet rules, meal logs, weight entries, and Hoʻoponopono AI greetings</li>
                </ul>
                <p className="pt-1 text-[11px]">
                  Live AI replies and Google Maps tiles need an active internet connection.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
