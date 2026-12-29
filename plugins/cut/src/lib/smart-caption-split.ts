/** Plan natural caption boundaries without deleting spoken words. Actual cue edits use the editor's split operation. */
export const CAPTION_SPLIT_MODES=[12,18,24] as const;
export type CaptionSplitMode=typeof CAPTION_SPLIT_MODES[number];
export const SPLIT_BATCH_LIMIT=200;
export const MIN_SPLIT_SECONDS=.65;
const CJK=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const CLOSE=/^[\s，。、；：！？,.!?;:%％…）)」』】》〉”’]/u;
const OPEN=/[（(「『【《〈“‘]$/u;
const SENTENCE=/[。！？!?；;]$/u, PAUSE=/[，、,:：]$/u;
const WIDTH = (s:string)=>CJK.test(s)?2:1;
export type SplitPart = {from:number;to:number;words:string};
type Boundary={at:number;w:number;bonus:number};
/** Prefer punctuation and Chinese word boundaries; never force a split inside an English word or numeric unit. */
export function splitCaptionText(plain:string,duration:number,mode:CaptionSplitMode):SplitPart[]{
  if(!plain.trim()||!Number.isFinite(duration)||duration<MIN_SPLIT_SECONDS*2||plain.length>4000)return [];
  const segments=[...new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(plain)];
  const wordEnds=new Set([...new Intl.Segmenter('zh',{granularity:'word'}).segment(plain)].map(s=>s.index+s.segment.length));
  const target=mode*2;
  let width=0;
  const boundaries:Boundary[]=[];
  for(let i=0;i<segments.length;i++){
    const a=segments[i].segment,b=segments[i+1]?.segment??'';
    width+=WIDTH(a);
    if(!b)break;
    const at=segments[i+1].index;
    if(CLOSE.test(b)||OPEN.test(a))continue;
    if(/[\d０-９]$/u.test(a)&&/^[\d０-９元倍次秒分时天万公斤]/u.test(b))continue;
    if(!/\s$/u.test(a)&&!SENTENCE.test(a)&&!PAUSE.test(a)&&!CJK.test(a)&&!CJK.test(b))continue;
    boundaries.push({at,w:width,bonus:SENTENCE.test(a.trimEnd())?1:PAUSE.test(a.trimEnd()) ? .55 : wordEnds.has(at) ? .25 : 0});
  }
  if(width<=target*1.10 || !boundaries.length)return [];
  const parts=Math.min(6,Math.floor(duration/MIN_SPLIT_SECONDS),Math.max(2,Math.round(width/target)));
  if(parts<2)return [];
  const cuts:Boundary[]=[];
  let last=0,lastAt=0;
  for(let i=0;i<parts-1;i++){
    const remaining=parts-i, ideal=(width-last)/remaining, min=Math.max(5,ideal*.47);
    const options=boundaries.filter(b=>b.at>lastAt&&b.w-last>=min&&width-b.w>=min*(remaining-1));
    if(!options.length)break;
    const score=(b:Boundary)=>Math.abs(b.w-last-ideal)/ideal - b.bonus*.62;
    const best=options.sort((a,b)=>score(a)-score(b)||a.at-b.at)[0];
    if(!best||best.w-last>ideal*1.7)break;
    cuts.push(best);last=best.w;lastAt=best.at;
  }
  if(!cuts.length)return [];
  const marks=[0,...cuts.map(c=>c.at),plain.length];
  return marks.slice(0,-1).map((from,i)=>({from,to:marks[i+1],words:plain.slice(from,marks[i+1]).trim()}));
}

export interface SplitCue {id:string;start:number;end:number;text:string}
export interface SplitTrack {cues:readonly SplitCue[]}
export type SplitRow={id:string;before:string;after:string[];start:number;end:number};
const noSpace=(s:string)=>s.replace(/\s+/gu,'');
/** Apply through the existing split primitive. Each original cue is all-or-nothing, and exact non-whitespace words,
 * original endpoints, contiguous timing and a readable minimum duration are verified before accepting it. */
export function splitCaptionTrack<T extends SplitTrack>(track:T,ids:ReadonlySet<string>|null,mode:CaptionSplitMode,
  plain:(text:string)=>string,split:(value:T,id:string,words:string,at:number)=>{vtt:T;id:string|null}):
  {vtt:T;rows:SplitRow[];skipped:number;limit:boolean}{
  let vtt=track,skipped=0,checked=0,limit=false;
  const rows:SplitRow[]=[];
  for(const cue of track.cues){
    if(ids&&!ids.has(cue.id))continue;
    if(checked++>=SPLIT_BATCH_LIMIT){limit=true;break;}
    const before=plain(cue.text),parts=splitCaptionText(before,cue.end-cue.start,mode);
    if(parts.length<2)continue;
    let next=vtt, current=cue.id;
    const created=[cue.id];
    let bad=false;
    for(let i=0;i<parts.length-1;i++){
      const currentCue=next.cues.find(c=>c.id===current);
      if(!currentCue){bad=true;break;}
      const words=plain(currentCue.text);
      // The remaining cue starts at the next planned word, with only whitespace trimmed by the editor.
      const cut=parts[i].words.length+(words.length-words.trimStart().length);
      if(!words.slice(0,cut).trim()||!words.slice(cut).trim()){bad=true;break;}
      let result:{vtt:T;id:string|null};
      try { result=split(next,current,words,cut); } catch {bad=true;break;}
      if(!result.id||created.includes(result.id)){bad=true;break;}
      next=result.vtt;current=result.id;created.push(current);
    }
    const spans=created.map(id=>next.cues.find(c=>c.id===id));
    if(bad||spans.some(c=>!c)){skipped++;continue;}
    const joined=spans.map(c=>plain(c!.text));
    if(noSpace(joined.join(''))!==noSpace(before)||Math.abs(spans[0]!.start-cue.start)>.001||
      Math.abs(spans.at(-1)!.end-cue.end)>.001||spans.some((c,i)=>c!.end-c!.start<MIN_SPLIT_SECONDS-.001||
      (i>0&&Math.abs(c!.start-spans[i-1]!.end)>.001))){skipped++;continue;}
    vtt=next;rows.push({id:cue.id,before,after:joined,start:cue.start,end:cue.end});
  }
  return {vtt,rows,skipped,limit};
}
