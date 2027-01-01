import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMapView,
  Pin,
  useApiLoadingStatus,
  APILoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Pause, Play, Square, Trash2 } from 'lucide-react';
import type { ActivityKind, DistanceUnit } from '../types';
import { formatDistance, haversineKm, kmToDisplayDistance } from '../lib/storage';

interface OutdoorMapTrackerProps {
  distanceUnit: DistanceUnit;
  languageCode: string;
  onSaveOutdoorSession: (entry: {
    kind: ActivityKind;
    activeMinutes: number;
    distanceKm: number;
    note: string;
  }) => void;
}

const OUTDOOR_MODES: Array<{ kind: ActivityKind; label: string }> = [
  { kind: 'jog', label: 'Jogging' },
  { kind: 'walk', label: 'Walking' },
  { kind: 'run', label: 'Running' },
  { kind: 'cycle', label: 'Cycling' },
  { kind: 'football', label: 'Outdoor Sport' },
];

const DEFAULT_CENTER = { lat: 17.385, lng: 78.4867 };

function RoutePolylineOverlay({ path }: { path: Array<{ lat: number; lng: number }> }) {
  const map = useMap();
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map) return;
    if (!polylineRef.current) {
      polylineRef.current = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: '#2563eb',
        strokeOpacity: 0.92,
        strokeWeight: 4,
      });
      polylineRef.current.setMap(map);
    } else {
      polylineRef.current.setPath(path);
    }
  }, [map, path]);

  useEffect(() => {
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, []);

  return null;
}

function MapCameraFollow({
  target,
  followTrigger,
}: {
  target: { lat: number; lng: number } | null;
  followTrigger: number;
}) {
  const map = useMap();
  const lat = target?.lat ?? null;
  const lng = target?.lng ?? null;

  useEffect(() => {
    if (!map || lat === null || lng === null) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng, followTrigger]);

  return null;
}

function MapsStatusNotice() {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs text-[#92400e]">
        Google Maps could not load right now. You can still use the live timer and distance logging above.
      </div>
    );
  }
  return null;
}

export function OutdoorMapTracker({
  distanceUnit,
  languageCode,
  onSaveOutdoorSession,
}: OutdoorMapTrackerProps) {
  const [apiKey, setApiKey] = useState<string>(
    () => ((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '').trim()
  );
  const [mode, setMode] = useState<ActivityKind>('jog');
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [points, setPoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [currentPos, setCurrentPos] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);
  const [followTrigger, setFollowTrigger] = useState(0);
  const [locStatus, setLocStatus] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const prevPtRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (apiKey) return;
    let active = true;
    fetch('/api/maps-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.mapsApiKey === 'string' && data.mapsApiKey.trim()) {
          setApiKey(data.mapsApiKey.trim());
        }
      })
      .catch(() => {
        // Ignore config lookup failure
      });
    return () => {
      active = false;
    };
  }, [apiKey]);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    prevPtRef.current = null;
  }, []);

  const handleLocateMe = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocStatus('Geolocation is not supported in this browser.');
      return;
    }
    setLocStatus('Locating you…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCurrentPos(pt);
        setCenter(pt);
        setFollowTrigger((n) => n + 1);
        setLocStatus(null);
      },
      () => {
        setLocStatus(
          'Location permission was denied or unavailable. Enable location access to center the map on your outdoor route.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    if (!recording) {
      stopWatch();
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);

    if ('geolocation' in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          if (pos.coords.accuracy > 60) return;
          const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCurrentPos(next);
          setCenter(next);
          setFollowTrigger((n) => n + 1);
          setLocStatus(null);

          if (prevPtRef.current) {
            const delta = haversineKm(
              prevPtRef.current.lat,
              prevPtRef.current.lng,
              next.lat,
              next.lng
            );
            if (delta >= 0.004 && delta <= 0.25) {
              setDistanceKm((d) => Number((d + delta).toFixed(4)));
              setPoints((prev) => [...prev.slice(-1999), next]);
            }
          } else {
            setPoints((prev) => (prev.length === 0 ? [next] : prev));
          }
          prevPtRef.current = next;
        },
        () => {
          setLocStatus(
            'GPS signal unavailable right now — timer is still counting. Move outdoors or allow location permission.'
          );
        },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 }
      );
    } else {
      setLocStatus('Geolocation is unavailable on this device.');
    }

    return () => {
      window.clearInterval(timer);
      stopWatch();
    };
  }, [recording, stopWatch]);

  const handleSave = () => {
    setRecording(false);
    const mins = Math.max(1, Math.round(elapsedSec / 60));
    const finalDist = Number(distanceKm.toFixed(2));
    if (elapsedSec < 5 && finalDist === 0) return;
    const modeLabel = OUTDOOR_MODES.find((m) => m.kind === mode)?.label ?? 'Outdoor session';
    onSaveOutdoorSession({
      kind: mode,
      activeMinutes: mins,
      distanceKm: finalDist,
      note: `${modeLabel} · GPS map route (${points.length} pts)`,
    });
    setElapsedSec(0);
    setDistanceKm(0);
    setPoints([]);
  };

  const handleClear = () => {
    setRecording(false);
    setElapsedSec(0);
    setDistanceKm(0);
    setPoints([]);
    setLocStatus(null);
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const paceText = (() => {
    const distVal = kmToDisplayDistance(distanceKm, distanceUnit);
    if (distVal < 0.05 || elapsedSec < 10) return '—';
    const minPerUnit = elapsedSec / 60 / distVal;
    const whole = Math.floor(minPerUnit);
    const rem = Math.round((minPerUnit - whole) * 60);
    return `${whole}:${String(rem).padStart(2, '0')} /${distanceUnit}`;
  })();

  const startPoint = points[0] ?? null;
  const endPoint = points.length > 0 ? points[points.length - 1] : currentPos;

  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              Outdoor route map (Google Maps)
            </h2>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Track your live jogging, walking, cycling, or outdoor sports path on the map with consent-based GPS.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLocateMe}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>Center on me</span>
        </button>
      </div>

      {/* Mode Selector */}
      <div className="flex flex-wrap gap-1.5">
        {OUTDOOR_MODES.map((m) => (
          <button
            key={m.kind}
            type="button"
            disabled={recording}
            onClick={() => setMode(m.kind)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
              mode === m.kind
                ? 'bg-[var(--accent)] text-white'
                : 'border border-[var(--line)] bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Map Surface */}
      {apiKey ? (
        <APIProvider apiKey={apiKey} libraries={['marker']} language={languageCode || 'en'}>
          <MapsStatusNotice />
          <div className="relative h-[340px] sm:h-[380px] w-full overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]">
            <GoogleMapView
              defaultCenter={center}
              defaultZoom={15}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={true}
              fullscreenControl={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <MapCameraFollow target={currentPos} followTrigger={followTrigger} />
              {points.length > 1 && <RoutePolylineOverlay path={points} />}
              {startPoint && (
                <AdvancedMarker position={startPoint} title="Route start">
                  <Pin background="#059669" borderColor="#065f46" glyphColor="#ffffff" scale={0.95} />
                </AdvancedMarker>
              )}
              {endPoint && (
                <AdvancedMarker position={endPoint} title="Current location">
                  <Pin background="#2563eb" borderColor="#1d4ed8" glyphColor="#ffffff" scale={1.05} />
                </AdvancedMarker>
              )}
            </GoogleMapView>
          </div>
        </APIProvider>
      ) : (
        <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--canvas)] px-6 text-center text-xs text-[var(--ink-muted)]">
          Google Maps key is not configured in this environment yet. Add it in Settings &gt; Secrets to view the live route map.
        </div>
      )}

      {locStatus && (
        <p className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2 text-xs text-[#92400e]">
          {locStatus}
        </p>
      )}

      {/* Live route telemetry strip & actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-t border-[var(--line)] pt-4">
        <div className="grid grid-cols-3 gap-5 sm:gap-8">
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Time</div>
            <div className="font-mono text-lg font-medium tabular-nums text-[var(--ink)]">
              {formatClock(elapsedSec)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Route distance</div>
            <div className="font-mono text-lg font-medium tabular-nums text-[var(--ink)]">
              {formatDistance(distanceKm, distanceUnit)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--ink-muted)]">Pace</div>
            <div className="font-mono text-lg font-medium tabular-nums text-[var(--ink)]">
              {paceText}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={() => setRecording(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{elapsedSec > 0 ? 'Resume route' : 'Start route'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setRecording(false)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#d97706] px-4 py-2 text-sm font-medium text-white hover:bg-[#b45309] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </button>
          )}

          {(elapsedSec > 0 || distanceKm > 0) && (
            <>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Save route</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear route"
                className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[#b91c1c] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <p className="text-[11px] text-[var(--ink-muted)]">
        Location tracking starts only when you press Start route or Center on me, and stops immediately when paused or saved. Routes are stored locally on your device.
      </p>
    </section>
  );
}
