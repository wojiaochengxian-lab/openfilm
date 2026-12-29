import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chooseMontage,planHighlightMontage,montageOps,montageMarkers} from './highlight-montage.ts';
const a={id:'a',startMs:1000,endMs:11000,title:'开场',score:3};
const b={id:'b',startMs:20000,endMs:40000,title:'实测',score:9};
const c={id:'c',startMs:55000,endMs:70000,title:'结果',score:6};
test('keeps source chronology, makes a gapless output with exact offsets',()=>{
  const p=planHighlightMontage([c,a,b],80000)!;
  assert.deepEqual(p.segments.map(s=>s.atMs),[0,10000,30000]);
  assert.equal(p.durationMs,45000);
  assert.deepEqual(p.segments.map(s=>s.title),['开场','实测','结果']);
});
test('selects whole clips fitting the requested length',()=>{
  assert.deepEqual(chooseMontage([a,b,c],80000,30),new Set(['a','b']));
  assert.deepEqual(chooseMontage([a,b,c],80000,10),new Set(['a']));
  assert.deepEqual(chooseMontage([a,b,c],80000,3),new Set());
});
test('breaks equal-duration ties by highlight score',()=>{
  assert.deepEqual(chooseMontage([a,{...a,id:'d',startMs:40000,endMs:50000,score:10}],80000,10),new Set(['d']));
});
test('rejects empty, overlap, duplicate, fractional and out-of-bounds input',()=>{
  for(const picked of [[],[a,a],[a,{...b,startMs:5000}],[{...a,startMs:0.3}],[c]]) {
    assert.equal(planHighlightMontage(picked,60000),null);
  }
  assert.equal(planHighlightMontage([a],NaN),null);
});
test('builds one track with source trim times and exact output positions',()=>{
  const p=planHighlightMontage([b,a],80000)!;
  assert.deepEqual(montageOps(p,'../../film.html',{w:1080,h:1920}),[
    {op:'stage',w:1080,h:1920},
    {op:'insert',clip:{src:'../../film.html',time:[1,11]},at:0,track:{insert:0}},
    {op:'insert',clip:{src:'../../film.html',time:[20,40]},at:10,track:0}
  ]);
  assert.deepEqual(montageMarkers(p).map(m=>[m.t,m.name]),[[0,'开场'],[10,'实测']]);
});
