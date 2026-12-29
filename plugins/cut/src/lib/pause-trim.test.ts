import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAUSE_BATCH_LIMIT, planPauseTrim, reviewedPauseCuts } from './pause-trim.ts';
const span = (start: number, end: number) => ({ start, end });
const cut = (cues: ReturnType<typeof span>[], mode = 'balanced' as const) => planPauseTrim(cues, [], mode).candidates.map(({ startMs, endMs }) => [startMs, endMs]);

test('only interior gaps, with breathing room on both ends; no leading/trailing guesses', () => {
  assert.deepEqual(cut([span(5, 6), span(8, 9), span(9.7, 11)]), [[6250, 7750]]);
  assert.deepEqual(cut([span(5, 6)]), []);
  assert.deepEqual(cut([]), []);
});
test('overlapping/nested and out-of-order cues form one interval; invalid times are ignored', () => {
  assert.deepEqual(cut([span(5, 7), span(1, 3), span(1.4, 1.8), span(2.5, 3.2), span(0,-1), span(NaN, 5)]), [[3450, 4750]]);
});
test('three modes vary both minimum gap and retained handles', () => {
  const cues = [span(0, 1), span(1.8, 2), span(3.4, 4)];
  const get = (mode: 'gentle' | 'balanced' | 'tight') => planPauseTrim(cues, [], mode).candidates.map(({startMs,endMs}) => [startMs,endMs]);
  assert.deepEqual(get('gentle'), []);
  assert.deepEqual(get('balanced'), [[2250,3150]]);
  assert.deepEqual(get('tight'), [[1150,1650],[2150,3250]]);
});
test('large uncaptioned sections are not automatically cut', () => {
  const p = planPauseTrim([span(0, 1), span(15, 16), span(18, 19)], [], 'balanced');
  assert.equal(p.skippedLong, 1);
  assert.deepEqual(p.candidates.map(c=>c.startMs), [16250]);
});
test('speech on another track protects the entire proposed cut, but touching edges do not', () => {
  const cues = [span(0, 1), span(3, 4), span(6, 7)];
  const p = planPauseTrim(cues, [span(1.6, 1.8), span(4, 4.25), span(5.75, 6)], 'balanced');
  assert.equal(p.skippedProtected, 1);
  assert.deepEqual(p.candidates.map(c=>c.startMs), [4250]);
});
test('millisecond rounding is conservative and never removes a fraction of a cue', () => {
  assert.deepEqual(cut([span(0, 1.0001), span(3.9999, 5)]), [[1251, 3749]]);
});
test('review selection excludes unchecked ranges and caps each batch', () => {
  const cues = Array.from({ length: 45 }, (_, i)=>span(i*3,i*3+1));
  const p = planPauseTrim(cues, [], 'balanced');
  const ids = new Set(p.candidates.slice(1).map(c=>c.id));
  const applied = reviewedPauseCuts(p.candidates, ids);
  assert.equal(applied.length, PAUSE_BATCH_LIMIT);
  assert.deepEqual(applied[0], { startMs: 4250, endMs: 5750 });
  assert.deepEqual(reviewedPauseCuts(p.candidates, new Set()), []);
});
