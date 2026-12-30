import React from 'react';
import { Scissors } from 'lucide-react';
import { cuePlain, splitCueAtWords, type Vtt } from '@openfilm/film/page';
import { useT } from 'openfilm/studio/react';
import { Note, fieldStyles } from './inspector-fields';
import { CAPTION_SPLIT_MODES, SPLIT_BATCH_LIMIT, splitCaptionTrack, type CaptionSplitMode } from '../lib/smart-caption-split';

const stamp=(sec:number)=>`${Math.floor(sec/60)}:${String(Math.floor(sec%60)).padStart(2,'0')}`;
export function SmartSplitPanel({vtt,ids,onSeek,onApply,onDone}:{
  vtt:Vtt;ids:readonly string[];onSeek:(ms:number)=>void;onApply:(next:Vtt)=>Promise<string|null>;onDone:()=>void;
}){
  const t=useT(),label=(key:string)=>t(`plugin.cut.captionTrack.splitAuto_${key}`);
  const [mode,setMode]=React.useState<CaptionSplitMode>(18);
  const [selected,setSelected]=React.useState(ids.length>0);
  const [busy,setBusy]=React.useState(false),[problem,setProblem]=React.useState<string|null>(null);
  const running=React.useRef(false);
  // This is the exact result the editor will save, not a simulated example.
  const plan=React.useMemo(()=>splitCaptionTrack(vtt,selected?new Set(ids):null,mode,cuePlain,splitCueAtWords),[vtt,ids,selected,mode]);
  const added=plan.rows.reduce((n,r)=>n+r.after.length-1,0);
  const apply=async()=>{
    if(running.current||!plan.rows.length)return;
    running.current=true;setBusy(true);setProblem(null);
    try {const error=await onApply(plan.vtt);if(error)setProblem(error);else onDone();}
    catch {setProblem(label('failed'));}finally{running.current=false;setBusy(false);}
  };
  return <div data-smart-caption-split="" className="flex flex-col gap-3 rounded-[8px] border border-[var(--border)] p-3">
    <div className="flex items-center justify-between gap-2"><span className="text-[13px] font-semibold text-[var(--text)]">{label('title')}</span><button type="button" disabled={busy} className={fieldStyles.link} onClick={onDone}>{label('close')}</button></div>
    <Note>{label('intro')}</Note>
    <label className="flex items-center gap-2 text-[12px] text-[var(--text)]"><span>{label('length')}</span><select disabled={busy} value={mode} onChange={e=>{setMode(Number(e.target.value) as CaptionSplitMode);setProblem(null);}}
      className="min-w-0 flex-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1.5">{CAPTION_SPLIT_MODES.map(n=><option key={n} value={n}>{label('lengthOption').replace('{n}',String(n))}</option>)}</select></label>
    <label className="flex items-center gap-2 text-[12px] text-[var(--text)]"><input type="checkbox" checked={selected} disabled={busy||(!ids.length&&!selected)} onChange={e=>{setSelected(e.target.checked);setProblem(null);}}/>{label('selected').replace('{n}',String(ids.length))}</label>
    <span className="text-[12px] font-medium text-[var(--text)]">{label('count').replace('{n}',String(plan.rows.length)).replace('{m}',String(added))}</span>
    {plan.rows.length?<div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
      {plan.rows.slice(0,40).map(row=><article key={row.id} className="flex flex-col gap-1.5 rounded-[6px] border border-[var(--border)] p-2">
        <button type="button" disabled={busy} className="text-left text-[11px] tabular-nums text-[var(--accent)] hover:underline" onClick={()=>onSeek(row.start*1000)}>{stamp(row.start)} – {stamp(row.end)}</button>
        <div className="text-[11px] text-[var(--text-muted)]">{row.before}</div>
        <div className="flex flex-col gap-1">{row.after.map((line,i)=><p key={i} className="rounded bg-[var(--bg-field)] px-2 py-1 text-[12px] text-[var(--text)]">{line}</p>)}</div>
      </article>)}
    </div>:<Note>{label('empty')}</Note>}
    {plan.rows.length>40?<Note>{label('previewLimit')}</Note>:null}
    {plan.skipped?<Note>{label('skipped').replace('{n}',String(plan.skipped))}</Note>:null}
    {plan.limit?<Note>{label('batch').replace('{n}',String(SPLIT_BATCH_LIMIT))}</Note>:null}
    {problem?<Note role="alert" bad>{problem}</Note>:null}
    <button type="button" disabled={busy||!plan.rows.length} onClick={()=>void apply()} className="flex h-8 items-center justify-center gap-1.5 rounded-[6px] bg-[var(--primary)] text-[12px] font-medium text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:opacity-40"><Scissors size={14}/>{label(busy?'applying':'apply')}</button>
    <Note>{label('safe')}</Note>
  </div>;
}
