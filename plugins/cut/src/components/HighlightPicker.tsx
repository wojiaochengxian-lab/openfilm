import React from 'react';
import { Copy, ScanLine } from 'lucide-react';
import { useT } from 'openfilm/studio/react';
import { cuePlain, type Vtt } from '@openfilm/film/page';
import { highlightCandidates, type HighlightLength, type HighlightCandidate } from '../lib/highlight-candidates';
import { Note, fieldStyles } from './inspector-fields';

const stamp = (ms: number) => {
  const sec = Math.floor(ms / 1000);
  return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}.${Math.floor(ms%1000/100)}`;
};
export function HighlightPicker({ vtt, onSeek, onMark, onDone }: {
  vtt: Vtt; onSeek: (ms: number) => void;
  onMark: (range: { startMs: number; endMs: number }) => boolean; onDone: () => void;
}) {
  const t = useT();
  const label = (id: string) => t(`plugin.cut.captionTrack.highlight_${id}`);
  const [target, setTarget] = React.useState<HighlightLength>(20);
  const [keyword, setKeyword] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState<{ id: string; kind: 'marked' | 'outside' | 'copied' | 'copyFailed' } | null>(null);
  const candidates = React.useMemo(() => highlightCandidates(vtt.cues.map(c => ({start:c.start,end:c.end,text:cuePlain(c.text)})),target,query),[vtt,target,query]);
  const copy = async (c: HighlightCandidate) => {
    try { await navigator.clipboard.writeText(c.title); setStatus({id:c.id,kind:'copied'}); }
    catch { setStatus({id:c.id,kind:'copyFailed'}); }
  };
  return (
    <div data-highlight-picker="" className="flex min-h-0 flex-col gap-3 rounded-[8px] border border-[var(--border)] px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[var(--text)]">{label('title')}</span>
        <button type="button" className={fieldStyles.link} onClick={onDone}>{label('close')}</button>
      </div>
      <Note>{label('intro')}</Note>
      <label className="flex items-center gap-2 text-[12px] text-[var(--text)]">
        <span>{label('length')}</span>
        <select value={target} className="min-w-0 flex-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1.5"
          onChange={e => {setTarget(Number(e.target.value) as HighlightLength);setStatus(null);}}>
          {([12,20,35] as const).map(s=><option key={s} value={s}>{label('seconds').replace('{s}',String(s))}</option>)}
        </select>
      </label>
      <form className="flex min-w-0 gap-1.5" onSubmit={e=>{e.preventDefault();setQuery(keyword);setStatus(null);}}>
        <input maxLength={80} value={keyword} onChange={e=>setKeyword(e.target.value)} aria-label={label('keyword')}
          placeholder={label('keyword')} className="min-w-0 flex-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1.5 text-[12px] text-[var(--text)]" />
        <button type="submit" className="shrink-0 rounded-[5px] border border-[var(--border)] px-2 text-[12px] text-[var(--text)] hover:bg-[var(--bg-hover)]">{label('search')}</button>
      </form>
      <span className="text-[12px] font-medium text-[var(--text)]">{label('found').replace('{n}',String(candidates.length))}</span>
      {candidates.length ? <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
        {candidates.map(c => (
          <article key={c.id} className="flex flex-col gap-2 rounded-[6px] border border-[var(--border)] px-2.5 py-2">
            <button type="button" onClick={()=>onSeek(c.startMs)} className="text-left text-[11px] tabular-nums text-[var(--accent)] hover:underline"
              title={label('seek')}>{stamp(c.startMs)} – {stamp(c.endMs)} · {label('seconds').replace('{s}',((c.endMs-c.startMs)/1000).toFixed(1))}</button>
            <div className="text-[11px] text-[var(--text-faint)]">{label('suggestedTitle')}</div>
            <p className="select-text break-words text-[12px] font-semibold text-[var(--text)]">{c.title}</p>
            <p className="max-h-24 overflow-auto whitespace-pre-wrap break-words text-[11.5px] text-[var(--text-muted)]">{c.excerpt}</p>
            {c.reasons.length ? <div className="flex flex-wrap gap-1">{c.reasons.map(r=><span key={r} className="rounded-[4px] bg-[var(--bg-field)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">{label(r)}</span>)}</div> : null}
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={()=>setStatus({id:c.id,kind:onMark(c)?'marked':'outside'})}
                className="flex flex-1 items-center justify-center gap-1 rounded-[5px] bg-[var(--primary)] px-2 py-1.5 text-[11px] text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"><ScanLine size={13}/>{label('mark')}</button>
              <button type="button" onClick={()=>void copy(c)} className="flex items-center gap-1 rounded-[5px] border border-[var(--border)] px-2 py-1.5 text-[11px] text-[var(--text)] hover:bg-[var(--bg-hover)]"><Copy size={13}/>{label('copy')}</button>
            </div>
            {status?.id===c.id ? <p role="status" className="text-[11px] text-[var(--text-muted)]">{label(status.kind)}</p> : null}
          </article>
        ))}
      </div> : <Note>{label('empty')}</Note>}
      <Note>{label('safety')}</Note>
    </div>
  );
}
