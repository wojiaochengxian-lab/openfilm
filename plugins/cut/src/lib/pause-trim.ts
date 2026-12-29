/** Conservative transcript-based rough cut. The gaps are candidates, not proof of silent audio. */
export interface SecondsSpan { start: number; end: number }
export interface CutRange { startMs: number; endMs: number }
export interface PauseCandidate extends CutRange {
  id: string;
  /** The whole subtitle gap, before handles are left on each side. */
  gapStartMs: number;
  gapEndMs: number;
}
export const PAUSE_MODES = {
  gentle: { minGapMs: 1500, keepMs: 350 },
  balanced: { minGapMs: 1000, keepMs: 250 },
  tight: { minGapMs: 650, keepMs: 150 },
} as const;
export type PauseMode = keyof typeof PAUSE_MODES;
export const PAUSE_BATCH_LIMIT = 30;
const MAX_GAP_MS = 12000; // likely a distinct scene or B-roll, not a spoken pause
const MIN_CUT_MS = 250;
const roundSpan = ({ start, end }: SecondsSpan): CutRange | null =>
  Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start &&
  Number.isSafeInteger(Math.floor(end * 1000))
    ? { startMs: Math.floor(start * 1000), endMs: Math.ceil(end * 1000) } : null;

/** Merge overlapping/nested captions; never mistake their overlaps for a safe pause. */
function union(spans: readonly SecondsSpan[]): CutRange[] {
  const out: CutRange[] = [];
  for (const r of spans.map(roundSpan).filter((r): r is CutRange => r != null).sort((a, b) => a.startMs - b.startMs)) {
    const prev = out.at(-1);
    if (prev && r.startMs <= prev.endMs) prev.endMs = Math.max(prev.endMs, r.endMs);
    else out.push({ ...r });
  }
  return out;
}

/** Only interior gaps of the chosen track; keep handles and exclude any speech/captions on other tracks. */
export function planPauseTrim(cues: readonly SecondsSpan[], protectedCues: readonly SecondsSpan[], mode: PauseMode) {
  const { minGapMs, keepMs } = PAUSE_MODES[mode];
  const lines = union(cues), protectedSpans = union(protectedCues);
  const candidates: PauseCandidate[] = [];
  let skippedLong = 0, skippedProtected = 0;
  let protectIndex = 0;
  for (let i = 1; i < lines.length; i++) {
    const a = lines[i - 1]!.endMs, b = lines[i]!.startMs;
    const gap = b - a;
    if (gap < minGapMs) continue;
    if (gap > MAX_GAP_MS) { skippedLong++; continue; }
    const startMs = a + keepMs, endMs = b - keepMs;
    if (endMs - startMs < MIN_CUT_MS) continue;
    while (protectIndex < protectedSpans.length && protectedSpans[protectIndex]!.endMs <= startMs) protectIndex++;
    if (protectedSpans[protectIndex] && protectedSpans[protectIndex]!.startMs < endMs) { skippedProtected++; continue; }
    candidates.push({ id: `${startMs}:${endMs}`, gapStartMs: a, gapEndMs: b, startMs, endMs });
  }
  return { candidates, skippedLong, skippedProtected };
}

/** A reviewed batch, in original timeline coordinates, with a finite cap. */
export function reviewedPauseCuts(candidates: readonly PauseCandidate[], picked: ReadonlySet<string>): CutRange[] {
  return candidates.filter(c => picked.has(c.id)).slice(0, PAUSE_BATCH_LIMIT).map(({ startMs, endMs }) => ({ startMs, endMs }));
}
