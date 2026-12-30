import type {MontagePlan} from './highlight-montage';
export const MONTAGE_TITLE_STYLES=['none','classic','bold','label'] as const;
export type MontageTitleStyle=typeof MONTAGE_TITLE_STYLES[number];
export type MontageTitle = {words:string;at:number;duration:number;box:{x:number;y:number;w:number;h:number};vars:Record<string,string>};
/** Editable opening titles placed in the upper safe area, apart from usual bottom captions. */
export function montageTitlePlan(plan:MontagePlan,stage:{w:number;h:number},style:MontageTitleStyle):MontageTitle[]{
  if(style==='none'||!Number.isFinite(stage.w)||!Number.isFinite(stage.h)||stage.w<1||stage.h<1)return [];
  const w=Math.max(1,Math.round(stage.w*.86)),h=Math.max(1,Math.round(Math.min(stage.h*.20,stage.w*.30)));
  const box={x:Math.round((stage.w-w)/2),y:Math.round(stage.h*.09),w,h};
  return plan.segments.flatMap(s=>{
    const words=Array.from(s.title.replace(/\s+/gu,' ').trim()).slice(0,72).join('');
    const duration=Math.min(2.8,(s.sourceEndMs-s.sourceStartMs)/1000);
    if(!words||duration<.65)return [];
    const motion=style==='bold'?'ts-letter-pop':style==='classic'?'rise':'fade';
    return [{words,at:s.atMs/1000,duration,box,vars:{'--size':'42vh','--wrap':'pre-wrap','--in':motion,'--in-time':Math.min(.55,duration*.3).toFixed(2)+'s','--loop':'none','--out':'fade-out','--out-time':Math.min(.24,duration*.2).toFixed(2)+'s'}}];
  });
}
