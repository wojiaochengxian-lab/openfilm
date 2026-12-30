import assert from 'node:assert/strict';
import {test} from 'node:test';
import {montageTitlePlan} from './montage-titles.ts';
const plan={durationMs:7100,segments:[{sourceStartMs:500,sourceEndMs:6500,atMs:0,title:'为什么值得关注？'},{sourceStartMs:9000,sourceEndMs:10100,atMs:6000,title:'实测结果'}]};
test('titles stay inside the source-derived montage segment and output canvas',()=>{
  for(const stage of [{w:1920,h:1080},{w:1080,h:1920}]){
    const titles=montageTitlePlan(plan,stage,'bold');
    assert.equal(titles.length,2);assert.deepEqual(titles.map(t=>t.at),[0,6]);
    for(const [i,t] of titles.entries()){
      assert.ok(t.at+t.duration<=(plan.segments[i].atMs+plan.segments[i].sourceEndMs-plan.segments[i].sourceStartMs)/1000+.0001);
      assert.ok(t.box.x>=0&&t.box.y>=0&&t.box.x+t.box.w<=stage.w&&t.box.y+t.box.h<=stage.h);
      assert.equal(t.vars['--in'],'ts-letter-pop');assert.equal(t.words,plan.segments[i].title);
    }
  }
});
test('optional and different styles choose different entrances; minimum length guard',()=>{
  assert.deepEqual(montageTitlePlan(plan,{w:1920,h:1080},'none'),[]);
  assert.equal(montageTitlePlan(plan,{w:1920,h:1080},'classic')[0].vars['--in'],'rise');
  assert.equal(montageTitlePlan(plan,{w:1920,h:1080},'label')[0].vars['--in'],'fade');
  assert.deepEqual(montageTitlePlan({durationMs:100,segments:[{sourceStartMs:0,sourceEndMs:100,atMs:0,title:'短'}]},{w:1920,h:1080},'bold'),[]);
});
