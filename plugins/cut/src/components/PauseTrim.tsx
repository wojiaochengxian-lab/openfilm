import React from 'react';
import { Loader2, Scissors } from 'lucide-react';
import { useT } from 'openfilm/studio/react';
import type { Vtt } from '@openfilm/film/page';
import { PAUSE_BATCH_LIMIT, PAUSE_MODES, planPauseTrim, reviewedPauseCuts, type CutRange, type PauseMode, type SecondsSpan } from '../lib/pause-trim';
import { Note, fieldStyles } from './inspector-fields';

export interface PauseTrimContext {
  protectedCues: readonly SecondsSpan[];
  blocked: 'locked' | 'loading' | null;
}
const seconds = (ms: number) => (ms / 1000).toFixed(2);
const stamp = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${String(Math.floor((ms % 1000) / 100)).padStart(1, '0')}`;
};

/** Preview first: the only action that changes the timeline is Apply, on reviewed ranges. */
export function PauseTrim({ vtt, context, onSeek, onCut, onDone }: {
  vtt: Vtt; context: PauseTrimContext; onSeek: (ms: number) => void;
  onCut: (ranges: readonly CutRange[]) => Promise<string | null>; onDone: () => void;
}) {
  const t = useT();
  const label = (id: string) => t(`plugin.cut.captionTrack.pauseTrim_${id}`);
  const [mode, setMode] = React.useState<PauseMode>('balanced');
  const plan = React.useMemo(() => planPauseTrim(vtt.cues, context.protectedCues, mode), [vtt, context.protectedCues, mode]);
  const key = plan.candidates.map(c => c.id).join('|');
  const initial = () => new Set(plan.candidates.slice(0, PAUSE_BATCH_LIMIT).map(c => c.id));
  const [choice, setChoice] = React.useState(() => ({ key, ids: initial() }));
  const picked = choice.key === key ? choice.ids : initial();
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const running = React.useRef(false);
  const ranges = reviewedPauseCuts(plan.candidates, picked);
  const savedMs = ranges.reduce((n, c) => n + c.endMs - c.startMs, 0);
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else if (next.size < PAUSE_BATCH_LIMIT) next.add(id);
    setChoice({ key, ids: next });
  };
  const apply = async () => {
    if (running.current || context.blocked || !ranges.length) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const why = await onCut(ranges);
      if (why) setProblem(why);
      else onDone();
    } catch { setProblem(label('failed')); }
    finally { running.current = false; setBusy(false); }
  };
  return (
    <div data-pause-trim="" className="flex min-h-0 flex-col gap-3 rounded-[8px] border border-[var(--border)] px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[var(--text)]">{label('title')}</span>
        <button type="button" className={fieldStyles.link} disabled={busy} onClick={onDone}>{label('close')}</button>
      </div>
      <p className="text-[11.5px] leading-relaxed text-[var(--text-muted)]">{label('intro')}</p>
      <label className="flex items-center gap-2 text-[12px] text-[var(--text)]">
        <span>{label('pace')}</span>
        <select data-pause-trim-mode="" value={mode} disabled={busy} onChange={e => { setMode(e.target.value as PauseMode); setChoice({ key: '', ids: new Set() }); setProblem(null); }}
          className="min-w-0 flex-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1.5">
          {(Object.keys(PAUSE_MODES) as PauseMode[]).map(m => <option key={m} value={m}>{label(m)}</option>)}
        </select>
      </label>
      {context.blocked ? <Note bad role="alert">{label(context.blocked)}</Note> : null}
      {plan.skippedProtected || plan.skippedLong ? <Note>{label('protected').replace('{n}', String(plan.skippedProtected)).replace('{m}', String(plan.skippedLong))}</Note> : null}
      <div className="flex items-baseline justify-between text-[12px]">
        <span className="font-medium text-[var(--text)]">{label('found').replace('{n}', String(plan.candidates.length))}</span>
        <span className="tabular-nums text-[var(--accent)]">{label('saved').replace('{s}', seconds(savedMs))}</span>
      </div>
      {plan.candidates.length ? (
        <>
          <div className="flex justify-between gap-2">
            <button type="button" className={fieldStyles.link} disabled={busy} onClick={() => setChoice({ key, ids: initial() })}>{label('pickBatch')}</button>
            <button type="button" className={fieldStyles.link} disabled={busy} onClick={() => setChoice({ key, ids: new Set() })}>{label('clear')}</button>
          </div>
          <div className="max-h-56 overflow-y-auto rounded-[5px] border border-[var(--border)]">
            {plan.candidates.map(c => (
              <div key={c.id} className="flex items-center gap-2 border-b border-[var(--border)] px-2 py-1.5 last:border-0">
                <input type="checkbox" checked={picked.has(c.id)} disabled={busy || (!picked.has(c.id) && picked.size >= PAUSE_BATCH_LIMIT)}
                  aria-label={label('pick').replace('{t}', stamp(c.startMs))} onChange={() => toggle(c.id)} />
                <button type="button" disabled={busy} onClick={() => onSeek(c.startMs)} className="min-w-0 flex-1 truncate text-left text-[11.5px] tabular-nums text-[var(--text)] hover:text-[var(--accent)]"
                  title={label('preview')}>{stamp(c.startMs)} – {stamp(c.endMs)}</button>
                <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">−{seconds(c.endMs-c.startMs)}s</span>
              </div>
            ))}
          </div>
          {plan.candidates.length > PAUSE_BATCH_LIMIT ? <Note>{label('batch').replace('{n}', String(PAUSE_BATCH_LIMIT))}</Note> : null}
        </>
      ) : <Note>{label('empty')}</Note>}
      <Note>{label('warning')}</Note>
      {problem ? <Note bad role="alert">{problem} {label('reviewAfter')}</Note> : null}
      <button type="button" data-pause-trim-apply="" disabled={busy || Boolean(context.blocked) || !ranges.length} onClick={() => void apply()}
        className="flex h-8 items-center justify-center gap-1.5 rounded-[6px] bg-[var(--primary)] text-[12px] font-medium text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:opacity-40">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Scissors size={14} />}
        {label('apply').replace('{n}', String(ranges.length))}
      </button>
    </div>
  );
}
