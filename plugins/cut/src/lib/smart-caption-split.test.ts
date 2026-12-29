import assert from 'node:assert/strict';
import {test} from 'node:test';
import {splitCaptionText,splitCaptionTrack,MIN_SPLIT_SECONDS} from './smart-caption-split.ts';
const text='今天我们带大家看看这款猫屋的设计，接下来一起实测承重能力，并且分享实际使用体验。';
test('splits long Chinese narration naturally, retaining all words',()=>{
  const parts=splitCaptionText(text,8,12);
  assert.ok(parts.length>=2);
  assert.equal(parts.map(p=>p.words).join(''),text);
  assert.ok(parts.every(p=>!/^[，。！？]/u.test(p.words)));
});
test('does not split Latin words, emoji or a numeric amount',()=>{
  const source='Look at the SuperComfortableProduct and the excellent 30% improvement 😀 while we compare the results.';
  const parts=splitCaptionText(source,10,12);
  assert.ok(parts.length>=2);
  assert.equal(parts.map(p=>p.words).join(' ').replace(/\s+/g,''),source.replace(/\s+/g,''));
  assert.ok(parts.some(p=>p.words.includes('SuperComfortableProduct')));
  assert.ok(parts.some(p=>p.words.includes('30%')));
  assert.ok(parts.some(p=>p.words.includes('😀')));
});
test('leaves short or too-brief cues alone',()=>{
  assert.deepEqual(splitCaptionText(text,.9,12),[]);
  assert.deepEqual(splitCaptionText('你好',8,12),[]);
});
const original={cues:[{id:'a',start:0,end:8,text}],notes:['original']};
type Track=typeof original;
let seq=0;
const split=(v:Track,id:string,words:string,at:number)=>{
  const c=v.cues.find(x=>x.id===id)!;
  const newId='new-'+ ++seq;
  const t=c.start+(c.end-c.start)*at/words.length;
  return {id:newId,vtt:{...v,cues:v.cues.flatMap(x=>x.id===id?[{...x,end:t,text:words.slice(0,at).trim()},{...x,id:newId,start:t,text:words.slice(at).trim()}]:[x])}};
};
test('applies through existing split adapter, verifies endpoints, continuity and original text',()=>{
  const result=splitCaptionTrack(original,null,12,s=>s,split);
  assert.equal(result.rows.length,1);
  assert.equal(result.vtt.cues[0].start,0);
  assert.equal(result.vtt.cues.at(-1)!.end,8);
  assert.equal(result.vtt.cues.map(c=>c.text).join(''),text);
  assert.ok(result.vtt.cues.every(c=>c.end-c.start>=MIN_SPLIT_SECONDS));
  assert.equal(original.cues.length,1);
});
test('rejects a failed or too short partial split atomically',()=>{
  const bad=(v:Track,id:string,words:string,at:number)=>{
    const r=split(v,id,words,at);r.vtt.cues[0].end=.05;return r;
  };
  const result=splitCaptionTrack(original,null,12,s=>s,bad);
  assert.equal(result.rows.length,0);assert.equal(result.skipped,1);assert.equal(result.vtt,original);
});
test('respects selection and will not alter unrelated cues',()=>{
  const result=splitCaptionTrack(original,new Set(['other']),12,s=>s,split);
  assert.equal(result.vtt,original);
});
