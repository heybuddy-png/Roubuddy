import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  ScanLine,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import type { MealKind } from '../types';

interface ScannedMeal {
  title: string;
  mealKind: MealKind;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  note: string;
}

interface ScannedRule {
  title: string;
  note: string;
}

interface ScanResult {
  summary: string;
  providerNote: string;
  suggestedCalorieGoal: number;
  meals: ScannedMeal[];
  rules: ScannedRule[];
  cautionNote: string;
}

interface ReceiptScannerCardProps {
  languageCode: string;
  languageName: string;
  languageNative: string;
  isOnline: boolean;
  onImportMeals: (meals: ScannedMeal[]) => void;
  onImportRules: (rules: ScannedRule[]) => void;
  onApplyCalorieGoal: (goal: number) => void;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

async function prepareUploadPayload(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string | null }> {
  if (file.type === 'application/pdf') {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read PDF file.'));
      reader.readAsDataURL(file);
    });
    return { base64, mimeType: 'application/pdf', previewUrl: null };
  }

  // Try resizing large phone photos on canvas for faster, smaller uploads
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = dataUrl;
    });

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    if (scale < 1 || file.size > 1.8 * 1024 * 1024) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        return { base64: compressed, mimeType: 'image/jpeg', previewUrl: compressed };
      }
    }
    return {
      base64: dataUrl,
      mimeType: ACCEPTED_TYPES.includes(file.type) ? file.type : 'image/jpeg',
      previewUrl: dataUrl,
    };
  } catch {
    // Fallback for formats canvas cannot decode (e.g., HEIC in some browsers)
    const fallbackUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.readAsDataURL(file);
    });
    return {
      base64: fallbackUrl,
      mimeType: file.type || 'image/jpeg',
      previewUrl: null,
    };
  }
}

export function ReceiptScannerCard({
  languageCode,
  languageName,
  languageNative,
  isOnline,
  onImportMeals,
  onImportRules,
  onApplyCalorieGoal,
}: ReceiptScannerCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [base64Data, setBase64Data] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [selectedMeals, setSelectedMeals] = useState<number[]>([]);
  const [selectedRules, setSelectedRules] = useState<number[]>([]);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [goalApplied, setGoalApplied] = useState(false);

  const resetAll = () => {
    setFileName(null);
    setMimeType('');
    setBase64Data('');
    setPreviewUrl(null);
    setError(null);
    setResult(null);
    setSelectedMeals([]);
    setSelectedRules([]);
    setImportNotice(null);
    setGoalApplied(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFileChange = async (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    setResult(null);
    setImportNotice(null);
    setGoalApplied(false);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Please upload a JPG, PNG, WEBP, HEIC image or PDF receipt.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File is too large. Please choose a receipt photo or PDF under 10 MB.');
      return;
    }

    try {
      const prepared = await prepareUploadPayload(file);
      setFileName(file.name);
      setMimeType(prepared.mimeType);
      setBase64Data(prepared.base64);
      setPreviewUrl(prepared.previewUrl);
    } catch {
      setError('Could not read that file. Please try uploading again.');
    }
  };

  const handleScan = async () => {
    if (!base64Data || !mimeType) return;
    if (!isOnline) {
      setError('You are currently offline. Reconnect to scan a receipt with AI.');
      return;
    }

    setScanning(true);
    setError(null);
    setImportNotice(null);
    setGoalApplied(false);

    try {
      const resp = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType,
          languageCode,
          languageName,
          languageNative,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not scan receipt.');
      }

      const scanRes: ScanResult = {
        summary: data.summary || '',
        providerNote: data.providerNote || '',
        suggestedCalorieGoal: Number(data.suggestedCalorieGoal) || 0,
        meals: Array.isArray(data.meals) ? data.meals : [],
        rules: Array.isArray(data.rules) ? data.rules : [],
        cautionNote: data.cautionNote || '',
      };
      setResult(scanRes);
      setSelectedMeals(scanRes.meals.map((_, i) => i));
      setSelectedRules(scanRes.rules.map((_, i) => i));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to scan this receipt right now.');
    } finally {
      setScanning(false);
    }
  };

  const toggleIndex = (list: number[], idx: number, setter: (v: number[]) => void) => {
    setter(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);
  };

  const handleImportSelected = () => {
    if (!result) return;
    const chosenMeals = result.meals.filter((_, i) => selectedMeals.includes(i));
    const chosenRules = result.rules.filter((_, i) => selectedRules.includes(i));
    if (chosenMeals.length > 0) onImportMeals(chosenMeals);
    if (chosenRules.length > 0) onImportRules(chosenRules);

    const parts: string[] = [];
    if (chosenMeals.length > 0) parts.push(`${chosenMeals.length} meal${chosenMeals.length === 1 ? '' : 's'}`);
    if (chosenRules.length > 0) parts.push(`${chosenRules.length} regulation${chosenRules.length === 1 ? '' : 's'}`);
    setImportNotice(parts.length ? `Added ${parts.join(' and ')} to your Diet tab.` : 'Select at least one item to import.');
  };

  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ScanLine className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
              AI dietitian receipt & plan scanner
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-muted)] max-w-xl">
            Upload a photo or PDF of your dietitian receipt, meal plan, or grocery nutrition sheet to automatically extract meals, calorie guides, and diet rules. Files are analyzed in memory and never stored on the server.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{fileName ? 'Replace file' : 'Upload / Snap photo'}</span>
          </button>
          {fileName && (
            <button
              type="button"
              onClick={resetAll}
              aria-label="Clear receipt"
              className="rounded-lg border border-[var(--line)] p-2 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2 text-xs text-[#92400e]">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Receipt scanning needs an active internet connection.</span>
        </div>
      )}

      {/* Selected file preview & Scan trigger */}
      {!fileName ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-xl border border-dashed border-[var(--line)] bg-[var(--canvas)] px-5 py-8 flex flex-col items-center justify-center gap-2 text-center hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          <Upload className="w-5 h-5 text-[var(--accent)]" />
          <div className="text-sm font-medium text-[var(--ink)]">
            Choose a dietitian receipt or meal plan photo / PDF
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            Supports JPG, PNG, WEBP, HEIC, or PDF
          </div>
        </button>
      ) : (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--canvas)] p-4">
          <div className="flex items-center gap-3 min-w-0">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Uploaded dietitian receipt preview"
                className="h-16 w-16 rounded-lg object-cover border border-[var(--line)] shrink-0"
              />
            ) : (
              <div className="h-16 w-16 rounded-lg border border-[var(--line)] bg-[var(--surface)] flex items-center justify-center text-[var(--accent)] shrink-0">
                <FileText className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-medium text-[var(--ink)] truncate">{fileName}</div>
              <div className="text-xs text-[var(--ink-muted)]">
                {mimeType === 'application/pdf' ? 'PDF document ready' : 'Image ready to scan'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={scanning || !isOnline}
            onClick={handleScan}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
            <span>{scanning ? 'Scanning receipt…' : 'Scan with AI'}</span>
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]">
          {error}
        </div>
      )}

      {/* Extracted Results */}
      {result && (
        <div className="space-y-5 border-t border-[var(--line)] pt-5">
          <div className="space-y-1.5">
            {result.providerNote && (
              <div className="text-[11px] font-semibold text-[var(--accent)]">
                {result.providerNote}
              </div>
            )}
            <p className="text-sm leading-relaxed text-[var(--ink)]">{result.summary}</p>
            {result.suggestedCalorieGoal > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                  Detected daily target: <strong className="text-[var(--ink)]">{result.suggestedCalorieGoal} kcal</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onApplyCalorieGoal(result.suggestedCalorieGoal);
                    setGoalApplied(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--line)] bg-[var(--canvas)] px-2.5 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                >
                  {goalApplied && <Check className="w-3 h-3" />}
                  <span>{goalApplied ? 'Target applied' : 'Apply daily target'}</span>
                </button>
              </div>
            )}
          </div>

          {result.meals.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink)]">
                Extracted meals ({selectedMeals.length}/{result.meals.length} selected)
              </div>
              <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--canvas)]">
                {result.meals.map((m, idx) => {
                  const checked = selectedMeals.includes(idx);
                  return (
                    <li key={`${m.title}-${idx}`} className="px-3.5 py-2.5">
                      <label className="flex items-start justify-between gap-3 cursor-pointer">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleIndex(selectedMeals, idx, setSelectedMeals)}
                            className="mt-1 rounded border-[var(--line)]"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--ink)]">{m.title}</div>
                            <div className="text-xs text-[var(--ink-muted)] capitalize">
                              {m.mealKind} · P {m.proteinG}g · C {m.carbsG}g · F {m.fatG}g
                              {m.note ? ` · ${m.note}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ink)] shrink-0">
                          {m.calories} kcal
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {result.rules.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--ink)]">
                Extracted diet regulations ({selectedRules.length}/{result.rules.length} selected)
              </div>
              <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--canvas)]">
                {result.rules.map((r, idx) => {
                  const checked = selectedRules.includes(idx);
                  return (
                    <li key={`${r.title}-${idx}`} className="px-3.5 py-2.5">
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleIndex(selectedRules, idx, setSelectedRules)}
                          className="mt-1 rounded border-[var(--line)]"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--ink)]">{r.title}</div>
                          {r.note && (
                            <div className="text-xs text-[var(--ink-muted)] mt-0.5">{r.note}</div>
                          )}
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {(result.meals.length > 0 || result.rules.length > 0) && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={selectedMeals.length === 0 && selectedRules.length === 0}
                onClick={handleImportSelected}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-medium text-white hover:bg-[#115e59] disabled:opacity-40 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Add selected to Diet tab</span>
              </button>
              {importNotice && (
                <span className="text-xs font-medium text-[#0f766e]">{importNotice}</span>
              )}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-xs text-[#92400e]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {result.cautionNote ||
                'Double-check every extracted item and number against your original receipt. AI diet advice is used at your own risk — consult a registered dietitian or qualified healthcare professional for medical advice.'}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
