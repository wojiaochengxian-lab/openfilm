/** Offline motion tiles: no optional library pack is required; durations stay editable in the inspector. */
import type { LibraryItem } from 'openfilm/studio';
import type { MotionSlot } from '@openfilm/film/page';
type Entry = [id: string, slot: MotionSlot, motion: string, seconds: number, zh: string, en: string];
const entries: Entry[] = [
  ["letter-rise","in","ts-letter-rise",0.85,"逐字浮入","Letter rise"],
  ["letter-pop","in","ts-letter-pop",0.95,"逐字弹跳","Letter pop"],
  ["iris","in","ts-iris-in",0.75,"中心展开","Center reveal"],
  ["elastic","in","ts-elastic-in",0.7,"弹性放大","Elastic zoom"],
  ["cinema-rise","in","rise",0.65,"电影上浮","Cinema rise"],
  ["soft-focus","in","blur",0.8,"柔焦显现","Soft focus"],
  ["type-wipe","in","type",0.9,"横向揭幕","Horizontal reveal"],
  ["stamp","in","stamp",0.5,"印章落版","Stamp"],
  ["float","loop","float",2.1,"轻盈悬浮","Gentle float"],
  ["pulse","loop","pulse",1.65,"节奏呼吸","Pulse"],
  ["glitch","loop","ts-glitch-loop",1.7,"错位抖动","Offset glitch"],
  ["sway","loop","ts-sway-loop",2.4,"柔和摇摆","Soft sway"],
  ["lift","out","lift",0.5,"向上淡退","Fade upwards"],
  ["mask-out","out","ts-mask-out",0.65,"中心收幕","Center close"],
  ["shrink","out","shrink",0.5,"缩小退场","Shrink"],
  ["soft-out","out","blur-out",0.65,"柔焦消散","Focus dissolve"],
];
export const READY_TEXT_MOTIONS: LibraryItem[] = entries.map(([id, slot, motion, seconds, zh, en]) => ({
  id: `typestudio/text-motion/${id}`, cat: 'text', group: slot, slot, kind: 'textmotion',
  name: { en, 'zh-CN': zh },
  vars: { [`--${slot}`]: motion, [`--${slot}-time`]: `${seconds}s` },
}));
