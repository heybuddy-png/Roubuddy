import { useCallback, useEffect, useRef, useState } from 'react';

// Minimal Web Bluetooth interfaces so TypeScript compiles cleanly without extra @types packages
interface BtCharacteristic {
  value?: DataView;
  readValue: () => Promise<DataView>;
  startNotifications: () => Promise<BtCharacteristic>;
  addEventListener: (type: string, listener: (e: Event) => void) => void;
  removeEventListener: (type: string, listener: (e: Event) => void) => void;
}

interface BtService {
  getCharacteristic: (uuid: string | number) => Promise<BtCharacteristic>;
}

interface BtGattServer {
  connected: boolean;
  connect: () => Promise<BtGattServer>;
  disconnect: () => void;
  getPrimaryService: (uuid: string | number) => Promise<BtService>;
}

interface BtDevice {
  id: string;
  name?: string;
  gatt?: BtGattServer;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

interface BtNavigator {
  bluetooth?: {
    requestDevice: (options: {
      filters?: Array<{ services?: Array<string | number>; namePrefix?: string }>;
      optionalServices?: Array<string | number>;
      acceptAllDevices?: boolean;
    }) => Promise<BtDevice>;
    getAvailability?: () => Promise<boolean>;
  };
}

export interface PairedDeviceMeta {
  id: string;
  name: string;
  lastConnectedAt: string;
  kind: 'heart_rate' | 'general';
}

export interface ConnectedDeviceState {
  id: string;
  name: string;
  heartRateBpm: number | null;
  batteryPct: number | null;
  manufacturer: string | null;
  model: string | null;
  connectedAt: string;
}

const PAIRED_STORAGE_KEY = 'roubuddy_paired_devices_v1';

const OPTIONAL_SERVICES: Array<string | number> = [
  'heart_rate',
  'battery_service',
  'device_information',
  'running_speed_and_cadence',
  'cycling_speed_and_cadence',
  'fitness_machine',
];

function parseHeartRate(value: DataView): number {
  const flags = value.getUint8(0);
  const is16Bit = (flags & 0x01) !== 0;
  return is16Bit ? value.getUint16(1, true) : value.getUint8(1);
}

function readUtf8(view: DataView): string {
  try {
    return new TextDecoder('utf-8').decode(view).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function loadPairedHistory(): PairedDeviceMeta[] {
  try {
    const raw = localStorage.getItem(PAIRED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

function savePairedHistory(list: PairedDeviceMeta[]) {
  try {
    localStorage.setItem(PAIRED_STORAGE_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // Ignore storage issues
  }
}

export function useBluetoothDevices() {
  const isSupported =
    typeof navigator !== 'undefined' && Boolean((navigator as unknown as BtNavigator).bluetooth);
  const [connecting, setConnecting] = useState(false);
  const [connectedDevice, setConnectedDevice] = useState<ConnectedDeviceState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pairedHistory, setPairedHistory] = useState<PairedDeviceMeta[]>(() => loadPairedHistory());

  const deviceRef = useRef<BtDevice | null>(null);
  const hrCharRef = useRef<BtCharacteristic | null>(null);
  const hrListenerRef = useRef<((e: Event) => void) | null>(null);
  const disconnectListenerRef = useRef<(() => void) | null>(null);

  const cleanupListeners = useCallback(() => {
    if (hrCharRef.current && hrListenerRef.current) {
      try {
        hrCharRef.current.removeEventListener('characteristicvaluechanged', hrListenerRef.current);
      } catch {
        // Ignore cleanup failure
      }
    }
    if (deviceRef.current && disconnectListenerRef.current) {
      try {
        deviceRef.current.removeEventListener('gattserverdisconnected', disconnectListenerRef.current);
      } catch {
        // Ignore cleanup failure
      }
    }
    hrCharRef.current = null;
    hrListenerRef.current = null;
    disconnectListenerRef.current = null;
  }, []);

  const disconnectDevice = useCallback(() => {
    cleanupListeners();
    if (deviceRef.current?.gatt?.connected) {
      try {
        deviceRef.current.gatt.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    deviceRef.current = null;
    setConnectedDevice(null);
    setError(null);
  }, [cleanupListeners]);

  useEffect(() => {
    return () => {
      cleanupListeners();
    };
  }, [cleanupListeners]);

  const connect = useCallback(
    async (mode: 'heart_rate' | 'all') => {
      setError(null);
      const bt = (navigator as unknown as BtNavigator).bluetooth;
      if (!bt) {
        setError(
          'Web Bluetooth is not available in this browser or embedded frame. Open Roubuddy directly in Chrome or Edge on desktop or Android (HTTPS) to pair your watch or sensor.'
        );
        return;
      }

      setConnecting(true);
      try {
        const device =
          mode === 'heart_rate'
            ? await bt.requestDevice({
                filters: [{ services: ['heart_rate'] }],
                optionalServices: OPTIONAL_SERVICES,
              })
            : await bt.requestDevice({
                acceptAllDevices: true,
                optionalServices: OPTIONAL_SERVICES,
              });

        if (deviceRef.current?.gatt?.connected) {
          disconnectDevice();
        }

        const displayName = device.name?.trim() || 'Bluetooth Device';
        const server = await device.gatt?.connect();
        if (!server) {
          throw new Error('Could not open GATT connection to this device.');
        }

        deviceRef.current = device;

        const onDisconnected = () => {
          cleanupListeners();
          setConnectedDevice(null);
          setError(`${displayName} disconnected.`);
        };
        disconnectListenerRef.current = onDisconnected;
        device.addEventListener('gattserverdisconnected', onDisconnected);

        let initialHr: number | null = null;
        let batteryPct: number | null = null;
        let manufacturer: string | null = null;
        let model: string | null = null;
        let hasHeartRate = false;

        // Subscribe to Heart Rate Measurement (0x180D / 0x2A37) if exposed
        try {
          const hrService = await server.getPrimaryService('heart_rate');
          const hrChar = await hrService.getCharacteristic('heart_rate_measurement');
          hasHeartRate = true;
          const onHrValue = (evt: Event) => {
            const target = evt.target as unknown as BtCharacteristic;
            if (!target?.value) return;
            const bpm = parseHeartRate(target.value);
            if (bpm > 25 && bpm < 245) {
              setConnectedDevice((prev) => (prev ? { ...prev, heartRateBpm: bpm } : prev));
            }
          };
          hrCharRef.current = hrChar;
          hrListenerRef.current = onHrValue;
          hrChar.addEventListener('characteristicvaluechanged', onHrValue);
          await hrChar.startNotifications();
          if (hrChar.value) {
            const bpm = parseHeartRate(hrChar.value);
            if (bpm > 25 && bpm < 245) initialHr = bpm;
          }
        } catch {
          // Heart rate service not exposed by this device — still connected fine
        }

        // Read Battery Level (0x180F / 0x2A19) if exposed
        try {
          const batService = await server.getPrimaryService('battery_service');
          const batChar = await batService.getCharacteristic('battery_level');
          const batVal = await batChar.readValue();
          batteryPct = batVal.getUint8(0);
        } catch {
          // Optional service unavailable
        }

        // Read Device Information (0x180A) if exposed
        try {
          const infoService = await server.getPrimaryService('device_information');
          try {
            const mChar = await infoService.getCharacteristic('manufacturer_name_string');
            manufacturer = readUtf8(await mChar.readValue()) || null;
          } catch {
            // Optional characteristic unavailable
          }
          try {
            const modChar = await infoService.getCharacteristic('model_number_string');
            model = readUtf8(await modChar.readValue()) || null;
          } catch {
            // Optional characteristic unavailable
          }
        } catch {
          // Optional service unavailable
        }

        const nowIso = new Date().toISOString();
        setConnectedDevice({
          id: device.id,
          name: displayName,
          heartRateBpm: initialHr,
          batteryPct,
          manufacturer,
          model,
          connectedAt: nowIso,
        });

        setPairedHistory((prev) => {
          const filtered = prev.filter((item) => item.id !== device.id);
          const next: PairedDeviceMeta[] = [
            {
              id: device.id,
              name: displayName,
              lastConnectedAt: nowIso,
              kind: hasHeartRate ? 'heart_rate' : 'general',
            },
            ...filtered,
          ];
          savePairedHistory(next);
          return next;
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/cancelled|canceled|no device selected/i.test(msg)) {
          // User closed picker — keep quiet
          return;
        }
        if (/permissions policy|disallowed/i.test(msg)) {
          setError(
            'Bluetooth is blocked inside this embedded preview frame. Open Roubuddy in its own Chrome or Edge tab to connect watches and Bluetooth devices.'
          );
          return;
        }
        setError(msg || 'Unable to connect to Bluetooth device. Make sure Bluetooth is turned on.');
      } finally {
        setConnecting(false);
      }
    },
    [cleanupListeners, disconnectDevice]
  );

  const forgetPaired = useCallback((id: string) => {
    setPairedHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      savePairedHistory(next);
      return next;
    });
  }, []);

  return {
    isSupported,
    connecting,
    connectedDevice,
    pairedHistory,
    error,
    connect,
    disconnectDevice,
    forgetPaired,
  };
}
