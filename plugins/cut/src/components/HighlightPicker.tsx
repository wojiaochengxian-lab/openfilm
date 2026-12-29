import React from 'react';
import { Copy, ScanLine } from 'lucide-react';
import { useLanguage, useT } from 'openfilm/studio/react';
import { appHost as studioHost } from 'openfilm/studio';
import { highlightBrief } from '../lib/ai-highlight-brief';
import { cuePlain, type Vtt } from '@openfilm/film/page';
import { highlightCandidates, type HighlightLength, type HighlightCandidate } from '../lib/highlight-candidates';
import { Note, fieldStyles } from './inspector-fields';
import { chooseMontage, MONTAGE_BUDGETS, planHighlightMontage } from '../lib/highlight-montage';
import { MONTAGE_TITLE_STYLES, type MontageTitleStyle } from '../lib/montage-titles';

const stamp = (ms: number) => {
  const sec = Math.floor(ms / 1000);
  return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}.${Math.floor(ms%1000/100)}`;
};
export function HighlightPicker({ vtt, totalMs, onSeek, onMark, onMontage, onDone }: {
  vtt: Vtt; totalMs: number; onSeek: (ms: number) => void;
  onMontage: ((candidates: readonly HighlightCandidate[],titleStyle:MontageTitleStyle) => Promise<string | null>) | null;
  onMark: (range: { startMs: number; endMs: number }) => boolean; onDone: () => void;
}) {
  const t = useT();
  const language = useLanguage();
  const label = (id: string) => t(`plugin.cut.captionTrack.highlight_${id}`);
  const [target, setTarget] = React.useState<HighlightLength>(20);
  const [keyword, setKeyword] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState<{ id: string; kind: 'marked' | 'outside' | 'copied' | 'copyFailed' } | null>(null);
  const candidates = React.useMemo(() => highlightCandidates(vtt.cues.map(c => ({start:c.start,end:c.end,text:cuePlain(c.text)})),target,query),[vtt,target,query]);
  const montageLabel = (id: string) => t(`plugin.cut.captionTrack.montage_${id}`);
  const [budget, setBudget] = React.useState<number>(60);
  const [titleStyle,setTitleStyle] = React.useState<MontageTitleStyle>('none');
  const [choice, setChoice] = React.useState<{key:string; ids:Set<string>} | null>(null);
  const [busy, setBusy] = React.useState(false);
  const running = React.useRef(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const choiceKey = JSON.stringify([budget,totalMs,candidates.map(c=>[c.id,c.title,c.score])]);
  const auto = React.useMemo(()=>chooseMontage(candidates,totalMs,budget),[candidates,totalMs,budget]);
  const picked = choice?.key===choiceKey ? choice.ids : auto;
  const chosen = candidates.filter(c=>picked.has(c.id));
  const plan = planHighlightMontage(chosen,totalMs);
  const toggle = (id: string) => {
    const ids = new Set(picked);
    if(ids.has(id)) ids.delete(id); else ids.add(id);
    setChoice({key:choiceKey,ids});
    setProblem(null);
  };
  const create = async () => {
    if(running.current || !plan || !onMontage) return;
    running.current=true;setBusy(true);setProblem(null);
    try { const why = await onMontage(chosen,titleStyle); if(why) setProblem(why); else onDone(); }
    catch { setProblem(montageLabel('failed')); }
    finally { running.current=false;setBusy(false); }
  };
  const ask = () => {
    const brief = highlightBrief(chosen.length ? chosen : candidates,language);
    if(brief && studioHost?.ask) studioHost.ask({text:brief,refs:[]});
  };
  const copy = async (c: HighlightCandidate) => {
    try { await navigator.clipboard.writeText(c.title); setStatus({id:c.id,kind:'copied'}); }
    catch { setStatus({id:c.id,kind:'copyFailed'}); }
  };
  return (
    <div data-highlight-picker="" className="flex min-h-0 flex-col gap-3 rounded-[8px] border border-[var(--border)] px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[var(--text)]">{label('title')}</span>
        <button type="button" className={fieldStyles.link} disabled={busy} onClick={onDone}>{label('close')}</button>
      </div>
      <Note>{label('intro')}</Note>
      <label className="flex items-center gap-2 text-[12px] text-[var(--text)]">
        <span>{label('length')}</span>
        <select value={target} disabled={busy} className="min-w-0 flex-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1.5"
          onChange={e => {setTarget(Number(e.target.value) as HighlightLength);setStatus(null);}}>
          {([12,20,35] as const).map(s=><option key={s} value={s}>{label('seconds').replace('{s}',String(s))}</option>)}
        </select>
      </label>
      <form className="flex min-w-0 gap-1.5" onSubmit={e=>{e.preventDefault();setQuery(keyword);setStatus(null);}}>
        <input disabled={busy} maxLength={80} value={keyword} onChange={e=>setKeyword(e.target.value)} aria-label={label('keyword')}
          placeholder={label('keyword')} className="min-w-0 flex-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1.5 text-[12px] text-[var(--text)]" />
        <button type="submit" disabled={busy} className="shrink-0 rounded-[5px] border border-[var(--border)] px-2 text-[12px] text-[var(--text)] hover:bg-[var(--bg-hover)]">{label('search')}</button>
      </form>
      <span className="text-[12px] font-medium text-[var(--text)]">{label('found').replace('{n}',String(candidates.length))}</span>
      {onMontage && candidates.length ? <div className="flex flex-col gap-2 rounded-[6px] bg-[var(--bg-field)] p-2">
        <label className="flex items-center gap-2 text-[12px] text-[var(--text)]"><span>{montageLabel('budget')}</span>
          <select value={budget} disabled={busy} onChange={e=>{setBudget(Number(e.target.value));setProblem(null);}} className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1">
            {MONTAGE_BUDGETS.map(s=><option key={s} value={s}>{label('seconds').replace('{s}',String(s))}</option>)}
          </select>
        </label>
        <div className="flex items-center justify-between gap-2"><button type="button" disabled={busy} className={fieldStyles.link} onClick={()=>{setChoice({key:choiceKey,ids:new Set(auto)});setProblem(null);}}>{montageLabel('auto')}</button>
          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">{montageLabel('estimate').replace('{n}',String(chosen.length)).replace('{s}',((plan?.durationMs??0)/1000).toFixed(1))}</span></div>
        <label className="flex items-center gap-2 text-[12px] text-[var(--text)]"><span>{montageLabel('titleStyle')}</span>
          <select value={titleStyle} disabled={busy} onChange={e=>setTitleStyle(e.target.value as MontageTitleStyle)} className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1">
            {MONTAGE_TITLE_STYLES.map(s=><option key={s} value={s}>{montageLabel('title_'+s)}</option>)}
          </select></label>
        <Note>{montageLabel('hint')}</Note>
      </div> : null}
      {candidates.length ? <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
        {candidates.map(c => (
          <article key={c.id} className="flex flex-col gap-2 rounded-[6px] border border-[var(--border)] px-2.5 py-2">
            {onMontage ? <label className="flex items-center gap-1.5 text-[11px] text-[var(--text)]"><input type="checkbox" checked={picked.has(c.id)} disabled={busy || c.endMs>totalMs} onChange={()=>toggle(c.id)} />{montageLabel('include')}</label> : null}
            <button type="button" disabled={busy} onClick={()=>onSeek(c.startMs)} className="text-left text-[11px] tabular-nums text-[var(--accent)] hover:underline"
              title={label('seek')}>{stamp(c.startMs)} – {stamp(c.endMs)} · {label('seconds').replace('{s}',((c.endMs-c.startMs)/1000).toFixed(1))}</button>
            <div className="text-[11px] text-[var(--text-faint)]">{label('suggestedTitle')}</div>
            <p className="select-text break-words text-[12px] font-semibold text-[var(--text)]">{c.title}</p>
            <p className="max-h-24 overflow-auto whitespace-pre-wrap break-words text-[11.5px] text-[var(--text-muted)]">{c.excerpt}</p>
            {c.reasons.length ? <div className="flex flex-wrap gap-1">{c.reasons.map(r=><span key={r} className="rounded-[4px] bg-[var(--bg-field)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">{label(r)}</span>)}</div> : null}
            <div className="flex flex-wrap gap-1.5">
              <button type="button" disabled={busy} onClick={()=>setStatus({id:c.id,kind:onMark(c)?'marked':'outside'})}
                className="flex flex-1 items-center justify-center gap-1 rounded-[5px] bg-[var(--primary)] px-2 py-1.5 text-[11px] text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"><ScanLine size={13}/>{label('mark')}</button>
              <button type="button" disabled={busy} onClick={()=>void copy(c)} className="flex items-center gap-1 rounded-[5px] border border-[var(--border)] px-2 py-1.5 text-[11px] text-[var(--text)] hover:bg-[var(--bg-hover)]"><Copy size={13}/>{label('copy')}</button>
            </div>
            {status?.id===c.id ? <p role="status" className="text-[11px] text-[var(--text-muted)]">{label(status.kind)}</p> : null}
          </article>
        ))}
      </div> : <Note>{label('empty')}</Note>}
      {onMontage ? <>
        {problem ? <Note bad role="alert">{problem}</Note> : null}
        <button type="button" data-create-montage="" disabled={busy || !plan} onClick={()=>void create()}
          className="flex h-8 items-center justify-center rounded-[6px] bg-[var(--primary)] px-2 text-[12px] font-medium text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:opacity-40">
          {montageLabel(busy?'creating':'create')}
        </button>
        <Note>{montageLabel('linked')}</Note>
      </> : null}
      {candidates.length && studioHost?.ask ? <>
        <button type="button" disabled={busy} onClick={ask} className="rounded-[6px] border border-[var(--border)] py-1.5 text-[12px] font-medium text-[var(--text)] hover:bg-[var(--bg-hover)]">{label('aiAsk')}</button>
        <Note>{label('aiNote')}</Note>
      </> : null}
      <Note>{label('safety')}</Note>
    </div>
  );
}
