import type { HighlightCandidate } from './highlight-candidates';
export type MontageSegment = { sourceStartMs: number; sourceEndMs: number; atMs: number; title: string };
export type MontagePlan = { segments: MontageSegment[]; durationMs: number };
export const MONTAGE_BUDGETS = [30, 60, 90] as const;
type Candidate = Pick<HighlightCandidate, 'id' | 'startMs' | 'endMs' | 'title' | 'score'>;
const valid = (c: Candidate, totalMs: number) => Number.isSafeInteger(c.startMs) && Number.isSafeInteger(c.endMs) &&
  c.startMs >= 0 && c.endMs > c.startMs && c.endMs <= totalMs;
/** Pick complete clips under the target, maximizing used time and using quality as the tie-breaker.
 * The finder returns at most six non-overlapping candidates, so exhaustive subsets stay small. */
export function chooseMontage(candidates: readonly Candidate[], totalMs: number, budgetSeconds: number): Set<string> {
  const eligible = candidates.filter(c => valid(c,totalMs) && Number.isFinite(c.score)).slice(0,6);
  const budget = budgetSeconds * 1000;
  if (!Number.isFinite(budget) || budget <= 0) return new Set();
  let best: Candidate[] = [], bestMs=0, bestScore=-Infinity;
  for(let mask=1;mask<(1<<eligible.length);mask++) {
    const next=eligible.filter((_,i)=>mask & (1<<i));
    const plan=planHighlightMontage(next,totalMs);
    if(!plan || plan.durationMs>budget) continue;
    const score=next.reduce((s,c)=>s+c.score,0);
    if(plan.durationMs>bestMs || (plan.durationMs===bestMs && score>bestScore)) {
      best=next;bestMs=plan.durationMs;bestScore=score;
    }
  }
  return new Set(best.map(c=>c.id));
}
/** Strict checks: no overlaps, invalid/out-of-bounds clips, duplicate IDs, or empty output. Source order is preserved. */
export function planHighlightMontage(picked: readonly Candidate[], totalMs: number): MontagePlan | null {
  if(!Number.isFinite(totalMs) || totalMs<=0 || picked.length<1 || picked.length>6 || new Set(picked.map(c=>c.id)).size!==picked.length) return null;
  const sorted=[...picked].sort((a,b)=>a.startMs-b.startMs || a.endMs-b.endMs);
  let end=0, atMs=0;
  const segments: MontageSegment[]=[];
  for(const c of sorted) {
    if(!valid(c,totalMs) || c.startMs<end) return null;
    segments.push({sourceStartMs:c.startMs,sourceEndMs:c.endMs,atMs,title:c.title});
    end=c.endMs;atMs+=c.endMs-c.startMs;
  }
  return {segments,durationMs:atMs};
}
/** Nested timeline clips use source in/out seconds; output starts are contiguous. */
export function montageOps(plan: MontagePlan, src: string, stage?: {w:number;h:number}) {
  const inserts=plan.segments.map((s,i)=>({
    op:'insert' as const, clip:{src, time:[s.sourceStartMs/1000,s.sourceEndMs/1000] as [number,number]},
    at:s.atMs/1000, track:i===0?{insert:0}:0,
  }));
  return stage?[{op:'stage' as const,w:stage.w,h:stage.h},...inserts]:inserts;
}
export function montageMarkers(plan: MontagePlan) {
  return plan.segments.map((s,i)=>({id:`montage-${i+1}`,t:s.atMs/1000,name:s.title,color:'purple' as const}));
}
