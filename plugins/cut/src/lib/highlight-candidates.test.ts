import assert from 'node:assert/strict';
import { test } from 'node:test';
import { highlightCandidates } from './highlight-candidates.ts';
const cues = [
  {start:0,end:4,text:'欢迎来到节目。'},
  {start:4,end:8,text:'为什么这款猫屋值得关注？'},
  {start:8,end:12,text:'实测承重提高了30%，这是关键。'},
  {start:12,end:16,text:'所以建议大家看清检测数据。'},
  {start:21,end:25,text:'接下来展示家居搭配方式。'},
  {start:25,end:29,text:'看看不同色彩的实际效果。'},
  {start:29,end:33,text:'最终推荐适合自己空间的款式。'},
];
test('ranks useful cue-aligned, non-overlapping candidates without mutating source',()=>{
  const saved=JSON.stringify(cues), got=highlightCandidates(cues,12);
  assert.ok(got.length>=2);
  assert.ok(got[0].reasons.includes('evidence'));
  assert.ok(got[0].reasons.includes('hook'));
  for(const c of got){
    assert.ok(cues.some(x=>x.start*1000===c.startMs));
    assert.ok(cues.some(x=>x.end*1000===c.endMs));
    assert.ok(c.endMs-c.startMs<=16200);
    assert.ok(!got.some(o=>o!==c && o.startMs<c.endMs && c.startMs<o.endMs));
    assert.ok(c.excerpt.includes(c.title.replace(/…$/u,'')));
  }
  assert.equal(JSON.stringify(cues),saved);
});
test('keyword filters candidates, case and width normalized',()=>{
  const got=highlightCandidates(cues,12,' ３０％ ');
  assert.ok(got.length && got.every(c=>c.reasons.includes('topic')));
  assert.deepEqual(highlightCandidates(cues,12,'not present'),[]);
});
test('does not bridge long pauses',()=>{
  const got=highlightCandidates([{start:0,end:6,text:'为什么需要做测试？'},{start:10,end:16,text:'最后展示测试结果。'}],12);
  assert.ok(got.length===2);
  assert.ok(got.every(c=>c.endMs<=6000 || c.startMs>=10000));
});
test('merges overlapping cues and never bisects one',()=>{
  const got=highlightCandidates([{start:3,end:8,text:'关键是测试结果。'},{start:0,end:4,text:'为什么要进行测试？'},{start:8,end:12,text:'最终公布实验数据。'}],12);
  assert.ok(got.length);
  assert.equal(got[0].startMs,0);
  assert.ok(got[0].endMs>=8000);
});
test('ignores invalid spans and filler-only speech',()=>{
  assert.deepEqual(highlightCandidates([{start:NaN,end:9,text:'为什么重要'},{start:-1,end:5,text:'为什么重要'},{start:2,end:1,text:'无效内容'},{start:0,end:12,text:'嗯。'}]),[]);
});
test('caps result count and uses deterministic ties',()=>{
  const many=Array.from({length:20},(_,i)=>({start:i*20,end:i*20+12,text:'为什么这项测试很重要？'}));
  const got=highlightCandidates(many,12);
  assert.equal(got.length,6);
  assert.deepEqual(got,highlightCandidates(many,12));
  assert.equal(got[0].startMs,0);
});
test('titles are Unicode-safe source excerpts',()=>{
  const got=highlightCandidates([{start:0,end:12,text:'为什么'+ '测试😀'.repeat(20)+'？'}],12);
  assert.ok(got.length);
  assert.ok(got[0].title.endsWith('…'));
  assert.equal(Array.from(got[0].title).length,37);
  assert.ok(got[0].excerpt.startsWith(got[0].title.slice(0,-1)));
});
