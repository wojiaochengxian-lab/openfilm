import React from 'react';
import { Sparkles } from 'lucide-react';
import { cuePlain, cueEscape, setCueRule, type Vtt } from '@openfilm/film/page';
import { useT } from 'openfilm/studio/react';
import { Note, fieldStyles } from './inspector-fields';
import { SMART_CAPTION_THEMES, SMART_CAPTION_COLORS, SMART_CAPTION_LIMIT, keywordSelector, planSmartCaptions, type SmartCaptionTheme } from '../lib/smart-caption-plan';

export function SmartCaptionPanel({ vtt, ids, all, onPreview, onSeek, onWrite }: {
  vtt: Vtt; ids: readonly string[]; all: boolean;
  onPreview: (next: Vtt | null) => void; onSeek: (ms:number) => void;
  onWrite: (next:Vtt) => Promise<string | null>;
}) {
  const t=useT(), label=(id:string)=>t(`plugin.cut.captionTrack.smart_${id}`);
  const [theme,setTheme]=React.useState<SmartCaptionTheme>('broadcast');
  const [custom,setCustom]=React.useState('');
  const [animate,setAnimate]=React.useState(true);
  const [showing,setShowing]=React.useState(false);
  const [busy,setBusy]=React.useState(false);
  const [status,setStatus]=React.useState<string|null>(null);
  const [failed,setFailed]=React.useState(false);
  const running=React.useRef(false), previewing=React.useRef(false);
  const previewRef=React.useRef(onPreview);previewRef.current=onPreview;
  const clear=()=>{if(previewing.current){previewing.current=false;previewRef.current(null);setShowing(false);}};
  React.useEffect(()=>()=>{if(previewing.current){previewing.current=false;previewRef.current(null);}},[]);
  // A new track revision or selection invalidates the preview; never commit an old preview.
  const scopeKey=all?'all':ids.join('|');
  React.useEffect(()=>{clear();setStatus(null);},[vtt,scopeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows=React.useMemo(()=>planSmartCaptions(vtt.cues,all?null:new Set(ids),theme,custom,animate,cuePlain,cueEscape),[vtt,all,ids,theme,custom,animate]);
  const byId=React.useMemo(()=>new Map(rows.map(r=>[r.id,r])),[rows]);
  const keywords=rows.reduce((n,r)=>n+r.spans.length,0);
  const sample=rows.find(r=>r.spans.length)??rows[0];
  const sampleCue=sample?vtt.cues.find(c=>c.id===sample.id):null;
  const styled=():Vtt=>{
    // The only payload edits are the reserved inline keyword wrappers. Existing cue IDs, times and placement stay.
    let next:Vtt={...vtt,cues:vtt.cues.map(c=>byId.has(c.id)?{...c,text:byId.get(c.id)!.payload}:c)};
    if(keywords) next=setCueRule(next,keywordSelector(theme),{color:SMART_CAPTION_COLORS[theme],'font-weight':'bold'});
    for(const r of rows) next=setCueRule(next,`::cue(#${r.id})`,r.declarations);
    return next;
  };
  const change=()=>{clear();setStatus(null);setFailed(false);};
  const preview=()=>{
    if(!rows.length||busy)return;
    if(showing){clear();return;}
    previewing.current=true;setShowing(true);setStatus(null);onPreview(styled());
    if(sampleCue) onSeek(Math.round(sampleCue.start*1000));
  };
  const apply=async()=>{
    if(running.current||!rows.length)return;
    running.current=true;setBusy(true);setStatus(null);setFailed(false);
    try {
      const next=styled();
      const error=await onWrite(next);
      clear();
      if(error){setFailed(true);setStatus(error);}else setStatus(label('done').replace('{n}',String(rows.length)));
    }catch{clear();setFailed(true);setStatus(label('failed'));}
    finally{running.current=false;setBusy(false);}
  };
  return <div data-smart-caption-panel="" className="flex flex-col gap-2.5 rounded-[8px] border border-[var(--border)] p-2.5">
    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text)]"><Sparkles size={14} className="text-[var(--accent)]"/>{label('title')}</div>
    <Note>{label(all?'scopeAll':'scopeSelected').replace('{n}',String(all?vtt.cues.length:ids.length))}</Note>
    <div className="grid grid-cols-3 gap-1.5">
      {SMART_CAPTION_THEMES.map(item=><button type="button" key={item} disabled={busy} aria-pressed={theme===item} onClick={()=>{change();setTheme(item);}}
        className={`flex min-w-0 flex-col items-center gap-1 rounded-[6px] border px-1 py-1.5 text-[11px] ${theme===item?'border-[var(--accent)] bg-[var(--bg-picked)] text-[var(--text)]':'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'}`}>
        <span style={{color:SMART_CAPTION_COLORS[item]}} className="grid h-8 w-full place-items-center rounded-[4px] bg-[#19222d] text-[16px] font-bold">Aa</span>
        <span className="max-w-full truncate">{label(item)}</span>
      </button>)}
    </div>
    <label className="flex flex-col gap-1 text-[11px] text-[var(--text)]">{label('keywords')}
      <input disabled={busy} maxLength={200} value={custom} onChange={e=>{change();setCustom(e.target.value);}} placeholder={label('keywordHint')}
        className="min-w-0 rounded-[5px] border border-[var(--border)] bg-[var(--bg-field)] px-2 py-1.5 text-[12px]"/>
    </label>
    <label className="flex items-center gap-2 text-[12px] text-[var(--text)]"><input type="checkbox" disabled={busy} checked={animate} onChange={e=>{change();setAnimate(e.target.checked);}}/>{label('motion')}</label>
    {sample ? <div className="rounded-[6px] bg-[#18212b] px-2 py-3 text-center">
      <span style={{color:sample.declarations.color,background:sample.declarations.background,fontWeight:Number(sample.declarations['font-weight']),borderRadius:sample.declarations['border-radius']}}
        className="inline-block max-h-24 max-w-full overflow-auto break-words px-2 py-1 text-[14px] leading-tight">
        {sample.spans.map((s,i)=><React.Fragment key={s.from}>{sample.plain.slice(i?sample.spans[i-1].to:0,s.from)}<b style={{color:SMART_CAPTION_COLORS[theme]}}>{s.word}</b></React.Fragment>)}
        {sample.plain.slice(sample.spans.at(-1)?.to??0)}
      </span>
    </div>:null}
    <div className="flex justify-between gap-1 text-[11px] text-[var(--text-muted)]"><span>{label('count').replace('{n}',String(rows.length)).replace('{k}',String(keywords))}</span>
      {sampleCue?<button type="button" className={fieldStyles.link} disabled={busy} onClick={()=>onSeek(Math.round(sampleCue.start*1000))}>{label('locate')}</button>:null}</div>
    {rows.length===SMART_CAPTION_LIMIT ? <Note>{label('limit').replace('{n}',String(SMART_CAPTION_LIMIT))}</Note>:null}
    {!rows.length?<Note>{label('empty')}</Note>:null}
    <div className="flex gap-2">
      <button type="button" disabled={busy||!rows.length} onClick={preview} className="flex-1 rounded-[6px] border border-[var(--border)] py-1.5 text-[12px] text-[var(--text)] hover:bg-[var(--bg-hover)] disabled:opacity-40">{label(showing?'stopPreview':'preview')}</button>
      <button type="button" disabled={busy||!rows.length} onClick={()=>void apply()} className="flex-1 rounded-[6px] bg-[var(--primary)] py-1.5 text-[12px] font-medium text-[var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:opacity-40">{label(busy?'applying':'apply')}</button>
    </div>
    {status?<Note bad={failed} role={failed?'alert':'status'}>{status}</Note>:null}
    <Note>{label('safe')}</Note>
  </div>;
}
