import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cuePlain,cueEscape,cueNodes,readVtt,writeVtt,cueCss} from '../../../../packages/openfilm/src/webvtt.mjs';
import {keywordSpans,highlightPayload,captionRole,captionDeclarations,planSmartCaptions,keywordSelector,SMART_CAPTION_LIMIT} from './smart-caption-plan.ts';
test('selects custom terms, Chinese numeric evidence and important phrases',()=>{
  const spans=keywordSpans('猫屋实测承重提高30%，关键看材料','猫屋');
  assert.deepEqual(spans.map(s=>s.word),['猫屋','实测','30%']);
  assert.equal(spans[0].kind,'custom');
  assert.deepEqual(keywordSpans('A+B and a+b','a+b').map(s=>s.word),['A+B','a+b']);
});
test('matches timed Chinese keywords across timestamp boundaries without moving clocks',()=>{
  const raw='<00:00:01.000>实<00:00:01.200>测<00:00:01.400>30<00:00:01.600>%';
  const next=highlightPayload(raw,'impact',keywordSpans(cuePlain(raw)),cuePlain,cueEscape);
  assert.equal(cuePlain(next),cuePlain(raw));
  assert.deepEqual(next.match(/<\d[^>]+>/g),raw.match(/<\d[^>]+>/g));
  const nodes=cueNodes(next);
  assert.ok(nodes.some(n=>n.type==='tag'&&n.classes.includes('ts-smart-impact')));
  assert.equal(highlightPayload(next,'impact',keywordSpans(cuePlain(raw)),cuePlain,cueEscape),next);
  const changed=highlightPayload(next,'editorial',keywordSpans(cuePlain(raw)),cuePlain,cueEscape);
  assert.ok(!changed.includes('ts-smart-impact'));
  assert.equal(cuePlain(changed),cuePlain(raw));
});
test('keeps original tags, speaker annotation and escaped literal text',()=>{
  const raw='<v Alice><b>关键</b>是 A&amp;B &lt;材料&gt;</v>';
  const next=highlightPayload(raw,'broadcast',keywordSpans(cuePlain(raw),'A&B'),cuePlain,cueEscape);
  assert.equal(cuePlain(next),cuePlain(raw));
  assert.ok(next.includes('<v Alice><b>'));
  assert.ok(next.includes('</b>'));
  assert.ok(next.includes('&amp;'));
  assert.equal(highlightPayload(next,'editorial',[],cuePlain,cueEscape),raw);
});
test('smaller dense subtitles and duration-bounded entry animation',()=>{
  assert.equal(captionRole('这是非常重要的一句话'.repeat(8),[]),'dense');
  assert.equal(captionRole('关键',keywordSpans('关键')),'emphasis');
  assert.equal(captionDeclarations('impact','emphasis',1,true)['--in'],'pop');
  assert.equal(captionDeclarations('broadcast','dense',.2,true)['--in'],'none');
  assert.ok(parseFloat(captionDeclarations('impact','dense',2,true)['--size'])<parseFloat(captionDeclarations('impact','emphasis',2,true)['--size']));
  assert.ok(!('--in' in captionDeclarations('broadcast','normal',2,false)));
  assert.ok(!('--font' in captionDeclarations('broadcast','normal',2,false)));
});
test('plans only safe selected cue IDs and does not mutate VTT metadata or timing',()=>{
  const vtt=readVtt('WEBVTT\n\nNOTE original\n\nc1\n00:00:01.000 --> 00:00:03.000 line:80%\n实测30%\n\nc2\n00:00:03.000 --> 00:00:05.000\n其他内容\n');
  const old=writeVtt(vtt);
  const rows=planSmartCaptions(vtt.cues,new Set(['c1']),'impact','',true,cuePlain,cueEscape);
  assert.equal(rows.length,1);
  assert.equal(rows[0].id,'c1');
  const after={...vtt,cues:vtt.cues.map(c=>c.id==='c1'?{...c,text:rows[0].payload}:c)};
  assert.deepEqual(readVtt(writeVtt(after)).cues.map(({id,start,end,settings,text})=>({id,start,end,settings,text:cuePlain(text)})),vtt.cues);
  assert.equal(writeVtt(vtt),old);
});
test('style selector is supported by the actual film renderer',()=>{
  const css=cueCss(keywordSelector('impact')+' { color: #FFD84D; font-weight: bold; }','[data-film-captions="0"]');
  assert.ok(css.includes('.cue-text :is(.ts-smart-impact)'));
  assert.ok(css.includes('#FFD84D'));
});
test('bounded batches and safe IDs',()=>{
  const cues=Array.from({length:SMART_CAPTION_LIMIT+20},(_,i)=>({id:i===0?'a}':'c'+i,start:i,end:i+1,text:'实测',settings:''}));
  const rows=planSmartCaptions(cues,null,'broadcast','',false,cuePlain,cueEscape);
  assert.equal(rows.length,SMART_CAPTION_LIMIT);
  assert.ok(rows.every(r=>r.id!=='a}'));
});
