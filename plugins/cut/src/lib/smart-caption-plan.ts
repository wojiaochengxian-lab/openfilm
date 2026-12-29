/** Deterministic caption styling. Keywords are exact excerpts; we never rewrite dialogue or timestamps. */
export const SMART_CAPTION_THEMES = ['broadcast','impact','editorial'] as const;
export type SmartCaptionTheme = typeof SMART_CAPTION_THEMES[number];
export type KeywordSpan = { from:number; to:number; word:string; kind:'custom'|'number'|'signal' };
export type CaptionRole = 'normal'|'emphasis'|'dense';
export const SMART_CAPTION_LIMIT = 600;
export const SMART_CAPTION_COLORS: Record<SmartCaptionTheme,string> = { broadcast:'#5DE7F3', impact:'#FFD84D', editorial:'#EAC995' };
const SIGNAL = /为什么|怎么做|如何|秘诀|最重要|关键|注意|千万|别再|误区|实测|测试结果|结论|建议|首次|限时|免费|升级|提升|对比|\b(?:why|how to|secret|important|mistake|results?|tested|recommend|limited|free|upgrade)\b/giu;
const NUMBER = /(?:[¥￥$€]\s*)?[０-９\d]+(?:[.．][０-９\d]+)?\s*(?:[%％]|元|倍|秒钟|秒|分钟|小时|万元|万|次|天|个|公斤|kg\b|km\b|\bpercent\b)|[¥￥$€]\s*[０-９\d]+(?:[.．][０-９\d]+)?/giu;
const escapeReg = (s:string) => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function keywordSpans(plain:string, custom=''): KeywordSpan[] {
  const options: (KeywordSpan & { priority:number })[]=[];
  const add = (re:RegExp, kind:KeywordSpan['kind'], priority:number) => {
    for(const m of plain.matchAll(re)) {
      const word=m[0].trimEnd();if(!word) continue;
      options.push({from:m.index,to:m.index+word.length,word,kind,priority});
    }
  };
  for(const word of [...new Set(custom.split(/[,，、;；\n]/u).map(s=>s.trim()).filter(Boolean))].slice(0,16)) {
    if(word.length<=40) add(new RegExp(escapeReg(word),'giu'),'custom',3);
  }
  add(NUMBER,'number',2);add(SIGNAL,'signal',1);
  const picked: KeywordSpan[]=[];
  for(const o of options.sort((a,b)=>b.priority-a.priority || (b.to-b.from)-(a.to-a.from) || a.from-b.from)) {
    if(picked.some(p=>o.from<p.to && p.from<o.to)) continue;
    picked.push({from:o.from,to:o.to,word:o.word,kind:o.kind});
    if(picked.length===3) break;
  }
  return picked.sort((a,b)=>a.from-b.from);
}
const classOf=(theme:SmartCaptionTheme)=>`ts-smart-${theme}`;
export const keywordSelector = (theme:SmartCaptionTheme)=>`::cue(.${classOf(theme)})`;
/** Only strips exact wrappers this tool generated; original formatting, cue tags and clocks remain. */
const stripOwn = (payload:string)=>payload.replace(/<c\.ts-smart-(?:broadcast|impact|editorial)>([^<>]*)<\/c>/gu,'$1');
/** Keep raw WebVTT tags and timestamps byte-for-byte. Map the keyword spans onto their text nodes
 * independently; Chinese ASR may put a timestamp between every character of a keyword. */
export function highlightPayload(payload:string, theme:SmartCaptionTheme, spans:readonly KeywordSpan[],
  decode:(raw:string)=>string, encode:(text:string)=>string):string {
  const cleaned=stripOwn(payload);
  if(!spans.length) return cleaned;
  let offset=0, at=0, out='';
  for(const m of cleaned.matchAll(/<[^<>]*>|([^<]+)/gu)){
    out+=cleaned.slice(at,m.index);at=m.index+m[0].length;
    if(m[1]==null){out+=m[0];continue;}
    const text=decode(m[0]), end=offset+text.length;
    const hits=spans.filter(s=>s.from<end && s.to>offset);
    if(!hits.length) out+=m[0];
    else {
      let cursor=0;
      for(const s of hits){
        const from=Math.max(0,s.from-offset), to=Math.min(text.length,s.to-offset);
        out+=encode(text.slice(cursor,from))+`<c.${classOf(theme)}>`+encode(text.slice(from,to))+'</c>';
        cursor=to;
      }
      out+=encode(text.slice(cursor));
    }
    offset=end;
  }
  return out+cleaned.slice(at);
}
export function captionRole(text:string, spans:readonly KeywordSpan[]):CaptionRole {
  // Han/kana letters occupy about twice the width of typical Latin letters.
  const width=Array.from(text).reduce((n,c)=>n+(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(c)?2:1),0);
  if(width>58 || text.includes('\n')) return 'dense';
  return spans.length?'emphasis':'normal';
}
/** Fixed, readable palettes with a smaller size on dense cues; do not replace the font or cue geometry. */
export function captionDeclarations(theme:SmartCaptionTheme, role:CaptionRole, duration:number, animate:boolean):Record<string,string>{
  const impact=theme==='impact', editorial=theme==='editorial', emphasis=role==='emphasis';
  const size=role==='dense'?3.8:emphasis?(impact?6.3:5.7):4.8;
  const weight=String(impact?(emphasis?900:750):editorial?(emphasis?650:500):(emphasis?800:650));
  const color=editorial?'#FFF7E8':'#FFFFFF', box=editorial?'rgba(18, 15, 12, 0.84)':impact?'rgba(12, 14, 19, 0.88)':'rgba(12, 22, 31, 0.82)';
  const shadow=impact?'0 .08em .13em rgba(0,0,0,.8)':'0 .05em .1em rgba(0,0,0,.65)';
  const radius=impact?'.14em':editorial?'.08em':'.22em', pad='.12em .38em';
  const out:Record<string,string>={'--size':size+'cqmin','font-size':size+'cqmin','--weight':weight,'font-weight':weight,
    '--color':color,color,'--fill':'none','--stroke':'0','--stroke-color':'transparent','-webkit-text-stroke':'0 transparent',
    '--box':box,background:box,'--box-pad':pad,padding:pad,'--box-radius':radius,'border-radius':radius,
    '--shadow':shadow,'text-shadow':shadow,'--glow':'none','line-height':role==='dense'?'1.2':'1.25'};
  if(animate){
    const safe=Number.isFinite(duration)&&duration>=.45;
    const motion=safe?(role==='dense'||editorial?'fade':impact&&emphasis?'pop':'rise'):'none';
    const seconds=safe?Math.min(impact && emphasis ? .32 : .28,duration*.33):0;
    Object.assign(out,{'--in':motion,'--in-time':seconds.toFixed(2)+'s','--loop':'none','--out':'none'});
  }
  return out;
}
export interface SmartCaptionCue {id:string;start:number;end:number;text:string;settings:string}
export interface SmartCaptionRow {id:string;plain:string;role:CaptionRole;spans:KeywordSpan[];payload:string;declarations:Record<string,string>}
export function planSmartCaptions(cues:readonly SmartCaptionCue[], ids:ReadonlySet<string>|null, theme:SmartCaptionTheme,
  custom:string, animate:boolean, decode:(raw:string)=>string, encode:(text:string)=>string):SmartCaptionRow[]{
  const rows:SmartCaptionRow[]=[];
  for(const c of cues){
    // CSS selector interpolation is restricted to safe existing IDs.
    if(!/^[\w-]+$/u.test(c.id) || (ids&&!ids.has(c.id)) || !Number.isFinite(c.start)||!Number.isFinite(c.end)||c.end<=c.start) continue;
    const plain=decode(c.text);if(!plain.trim()) continue;
    const spans=keywordSpans(plain,custom), role=captionRole(plain,spans);
    rows.push({id:c.id,plain,role,spans,payload:highlightPayload(c.text,theme,spans,decode,encode),declarations:captionDeclarations(theme,role,c.end-c.start,animate)});
    if(rows.length>=SMART_CAPTION_LIMIT)break;
  }
  return rows;
}
