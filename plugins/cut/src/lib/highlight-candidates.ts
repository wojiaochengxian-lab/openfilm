/** Local, deterministic transcript-based clip suggestions. No model or network is required. */
export type HighlightCue = { start: number; end: number; text: string };
export type HighlightLength = 12 | 20 | 35;
export type HighlightReason = 'topic' | 'hook' | 'evidence' | 'conclusion' | 'compact';
export type HighlightCandidate = {
  id: string; startMs: number; endMs: number; title: string; excerpt: string;
  reasons: HighlightReason[]; score: number;
};
const hook = /为什么|怎么做|如何|秘诀|关键|注意|千万|你知道|问题是|误区|别再|想要|最重要|\b(?:why|how to|secret|mistake|watch out|did you know)\b|[？?]/iu;
const evidence = /\d+(?:\.\d+)?\s*(?:%|％|元|倍|秒|分钟|小时|万|次|天|个|kg|x|\bpercent\b)|实测|测试|对比|数据|实验|证明|\b(?:tested|results?|data|compared)\b/iu;
const conclusion = /所以|因此|结论|最终|结果|建议|其实|总结|记住|\b(?:therefore|in short|the result|recommend|remember|finally)\b/iu;
const filler = /^(?:嗯+|啊+|呃+|额+|那个|就是说|然后|\b(?:um+|uh+|erm+|you know)\b)[。！？，、,.!?\s]*$/iu;
const clean = (s: string) => s.replace(/\s+/gu, ' ').trim();
const count = (s: string) => Array.from(s.replace(/[\s\p{P}]/gu, '')).length;
const normalize = (s: string) => s.normalize('NFKC').toLowerCase();
const excerptTitle = (text: string, query: string) => {
  const clauses = text.split(/(?<=[。！？!?；;])|(?<=\.)\s+/u).map(clean).filter(Boolean);
  const useful = clauses.filter(c => !filler.test(c) && count(c) >= 4);
  const rank = (c: string) => (query && normalize(c).includes(query) ? 8 : 0) + (hook.test(c) ? 4 : 0) +
    (evidence.test(c) ? 3 : 0) + (conclusion.test(c) ? 2 : 0);
  const clause = [...useful].sort((a,b) => rank(b) - rank(a))[0] ?? text;
  const letters = Array.from(clause);
  return letters.length > 36 ? letters.slice(0,36).join('').trimEnd() + '…' : clause;
};
/** Merge overlapping subtitle spans, so a candidate never starts or ends inside another cue. */
function unitsOf(cues: readonly HighlightCue[]) {
  const sorted = cues.filter(c => Number.isFinite(c.start) && Number.isFinite(c.end) && c.start >= 0 && c.end > c.start && typeof c.text === 'string')
    .map(c => ({start: c.start, end: c.end, text: clean(c.text)})).sort((a,b) => a.start-b.start || a.end-b.end);
  const units: HighlightCue[] = [];
  for (const c of sorted) {
    const last = units.at(-1);
    if (last && c.start < last.end) {
      last.end = Math.max(last.end, c.end);
      if (c.text && c.text !== last.text) last.text = clean(last.text + ' ' + c.text);
    } else units.push({...c});
  }
  return units;
}
/** Rank bounded, cue-aligned windows; keep up to six non-overlapping clips. The title is an excerpt, not invented copy. */
export function highlightCandidates(cues: readonly HighlightCue[], target: HighlightLength = 20, keyword = ''): HighlightCandidate[] {
  const units = unitsOf(cues);
  const query = normalize(clean(keyword));
  const limit = target * 1.35, min = Math.max(3, target * 0.35);
  const pool: HighlightCandidate[] = [];
  for (let i=0;i<units.length;i++) {
    if (!units[i].text || filler.test(units[i].text)) continue;
    let excerpt = '', speech = 0, lastEnd = units[i].start;
    let best: HighlightCandidate | undefined;
    // A fixed cue cap bounds the amount of work even for very dense subtitle tracks.
    for (let j=i;j<Math.min(units.length,i+80);j++) {
      const c = units[j];
      if (j>i && c.start-lastEnd>2.5) break;
      const duration = c.end-units[i].start;
      if (duration>limit) break;
      if (c.text && !filler.test(c.text)) speech += c.end-c.start;
      excerpt = clean(excerpt + ' ' + c.text);
      lastEnd = c.end;
      if (duration<min || count(excerpt)<6 || !c.text || filler.test(c.text)) continue;
      const topic = !!query && normalize(excerpt).includes(query);
      if (query && !topic) continue;
      const reasons: HighlightReason[] = [];
      if (topic) reasons.push('topic');
      if (hook.test(excerpt)) reasons.push('hook');
      if (evidence.test(excerpt)) reasons.push('evidence');
      if (conclusion.test(excerpt)) reasons.push('conclusion');
      if (speech/duration>=0.82) reasons.push('compact');
      const score = (topic?8:0) + (reasons.includes('hook')?4:0) + (reasons.includes('evidence')?3:0) +
        (reasons.includes('conclusion')?2:0) + Math.min(speech/duration,1)*2 + (/[。！？.!?]$/u.test(excerpt)?0.5:0) +
        Math.min(count(excerpt)/duration/4,1) - Math.abs(duration-target)/target*3;
      const startMs = Math.round(units[i].start*1000), endMs = Math.round(c.end*1000);
      if (endMs<=startMs) continue;
      const candidate = {id: `${startMs}-${endMs}`, startMs, endMs, title: excerptTitle(excerpt,query), excerpt, reasons, score};
      if (!best || score>best.score || (score===best.score && endMs<best.endMs)) best = candidate;
    }
    if (best) pool.push(best);
  }
  const ranked = pool.sort((a,b) => b.score-a.score || a.startMs-b.startMs || a.endMs-b.endMs);
  const picked: HighlightCandidate[] = [];
  for (const c of ranked) {
    if (picked.some(p => c.startMs<p.endMs && p.startMs<c.endMs)) continue;
    picked.push(c);
    if (picked.length===6) break;
  }
  return picked;
}
