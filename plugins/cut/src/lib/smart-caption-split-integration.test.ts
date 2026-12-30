import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cuePlain,readVtt,writeVtt,timedText} from '../../../film/lib/captions.mjs';
import {cueRule,splitCueAtWords} from '../../../film/src/lib/caption-edits.ts';
import {splitCaptionTrack} from './smart-caption-split.ts';
test('real editor split keeps style, positions, exact text and contiguous timings',()=>{
  const words='今天我们带大家看看这款猫屋的设计，接下来一起实测承重能力，并且分享实际使用体验。';
  const text=timedText(words,1,9);
  const track=readVtt('WEBVTT\n\nSTYLE\n::cue(#c1) { color: #ffd400; }\n\nc1\n00:00:01.000 --> 00:00:09.000 line:75%\n'+text+'\n\nc2\n00:00:10.000 --> 00:00:12.000\n下一段\n');
  const original=writeVtt(track);
  const made=splitCaptionTrack(track,new Set(['c1']),12,cuePlain,splitCueAtWords);
  assert.equal(made.rows.length,1);
  const segments=made.vtt.cues.filter(c=>c.id!=='c2');
  assert.ok(segments.length>=2);
  assert.equal(segments.map(c=>cuePlain(c.text)).join(''),words);
  assert.deepEqual(segments.map(c=>c.text).join('').match(/<\d[^>]+>/g),text.match(/<\d[^>]+>/g));
  assert.equal(segments[0].start,1);assert.equal(segments.at(-1)!.end,9);
  for(const c of segments){assert.equal(c.settings,'line:75%');assert.equal(cueRule(made.vtt,`::cue(#${c.id})`).color,'#ffd400');}
  assert.deepEqual(made.vtt.cues.find(c=>c.id==='c2'),track.cues[1]);
  assert.equal(writeVtt(track),original);
});
