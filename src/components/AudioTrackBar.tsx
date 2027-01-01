import { useEffect, useRef, useState } from 'react';
import {
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipForward,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  deleteAudioTrack,
  listAudioTracks,
  saveAudioTrack,
  type StoredTrack,
  type TrackCategory,
} from '../lib/audioStore';

interface AudioTrackBarProps {
  category: TrackCategory;
  title: string;
  subtitle: string;
  addButtonLabel: string;
  accentColor?: string;
}

export function AudioTrackBar({
  category,
  title,
  subtitle,
  addButtonLabel,
  accentColor = 'var(--accent)',
}: AudioTrackBarProps) {
  const [tracks, setTracks] = useState<StoredTrack[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(category === 'meditation');
  const [volume, setVolume] = useState(0.75);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    listAudioTracks(category).then((items) => {
      if (!active) return;
      setTracks(items);
      if (items.length > 0 && !activeId) {
        setActiveId(items[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, [category]);

  // Bind selected track blob to HTMLAudioElement cleanly
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const track = tracks.find((t) => t.id === activeId) ?? null;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    if (!track) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    const url = URL.createObjectURL(track.blob);
    objectUrlRef.current = url;
    audio.src = url;
    audio.volume = volume;
    audio.loop = loop;
    if (playing) {
      audio.play().catch(() => setPlaying(false));
    }

    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, tracks.length]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = loop;
    }
  }, [loop]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    try {
      const added: StoredTrack[] = [];
      for (const file of files) {
        if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(file.name)) {
          setErrorMsg('Please choose a valid audio file (MP3, M4A, WAV, OGG).');
          continue;
        }
        const saved = await saveAudioTrack(category, file);
        added.push(saved);
      }
      if (added.length > 0) {
        setTracks((prev) => [...prev, ...added]);
        if (!activeId) {
          setActiveId(added[0].id);
        }
      }
    } catch {
      setErrorMsg('Could not save song on this device. Please try a smaller audio file.');
    } finally {
      e.target.value = '';
    }
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !activeId) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setErrorMsg('Tap play again to allow audio playback.'));
    }
  };

  const handleNext = () => {
    if (tracks.length < 2 || !activeId) return;
    const idx = tracks.findIndex((t) => t.id === activeId);
    const next = tracks[(idx + 1) % tracks.length];
    setActiveId(next.id);
    setPlaying(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAudioTrack(id);
      setTracks((prev) => {
        const remaining = prev.filter((t) => t.id !== id);
        if (activeId === id) {
          setActiveId(remaining[0]?.id ?? null);
          setPlaying(false);
        }
        return remaining;
      });
    } catch {
      setErrorMsg('Could not remove song right now.');
    }
  };

  const formatSec = (s: number) => {
    if (!Number.isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const activeTrack = tracks.find((t) => t.id === activeId) ?? null;

  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => {
          if (loop) return;
          if (tracks.length > 1) {
            handleNext();
          } else {
            setPlaying(false);
          }
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0 bg-[var(--surface-muted)]"
            style={{ color: accentColor }}
          >
            <Music className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-[var(--ink)] truncate">
              {title}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] truncate">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{addButtonLabel}</span>
        </button>
      </div>

      {errorMsg && (
        <p className="text-xs text-[#991b1b] bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      {tracks.length === 0 ? (
        <p className="text-xs text-[var(--ink-muted)] border-t border-[var(--line)] pt-3">
          No songs added yet. Tap &ldquo;{addButtonLabel}&rdquo; to pick MP3, M4A, or WAV tracks — saved privately on this device.
        </p>
      ) : (
        <div className="space-y-3 border-t border-[var(--line)] pt-4">
          {/* Active transport row */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause song' : 'Play song'}
              style={{ backgroundColor: accentColor }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <div className="flex-1 min-w-[140px] space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[var(--ink)] truncate">
                  {activeTrack?.name}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)] shrink-0">
                  {formatSec(currentTime)} / {formatSec(duration)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(duration, 1)}
                step={0.5}
                value={currentTime}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = val;
                  setCurrentTime(val);
                }}
                aria-label="Seek audio position"
                className="w-full h-1.5 accent-[#2563eb] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {tracks.length > 1 && (
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next song"
                  className="rounded-md p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setLoop((l) => !l)}
                title={loop ? 'Loop enabled' : 'Loop disabled'}
                aria-label="Toggle loop"
                className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                  loop
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>
              <label className="hidden sm:inline-flex items-center gap-1 text-[var(--ink-muted)] pl-1">
                <Volume2 className="w-3.5 h-3.5" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="w-16 h-1.5 accent-[#2563eb] cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Track list */}
          <ul className="divide-y divide-[var(--line)] max-h-40 overflow-y-auto border-t border-[var(--line)]">
            {tracks.map((track) => {
              const isSelected = track.id === activeId;
              return (
                <li
                  key={track.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (track.id === activeId) {
                        togglePlay();
                      } else {
                        setActiveId(track.id);
                        setPlaying(true);
                      }
                    }}
                    className={`flex-1 min-w-0 text-left text-xs truncate cursor-pointer ${
                      isSelected
                        ? 'font-semibold text-[var(--accent)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {track.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${track.name}`}
                    onClick={() => handleDelete(track.id)}
                    className="rounded p-1 text-[var(--ink-muted)] hover:bg-[#fee2e2] hover:text-[#b91c1c] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
