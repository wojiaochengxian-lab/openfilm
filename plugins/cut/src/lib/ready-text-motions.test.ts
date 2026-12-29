import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { READY_TEXT_MOTIONS } from './ready-text-motions.ts';

test('every offline tile is unique, bilingual, has a valid slot and an actual animation in the renderer', () => {
  const page = readFileSync(new URL('../../../../packages/openfilm/library/text/text/files/text.html', import.meta.url), 'utf8');
  assert.equal(new Set(READY_TEXT_MOTIONS.map(m => m.id)).size, READY_TEXT_MOTIONS.length);
  assert.equal(READY_TEXT_MOTIONS.length, 16);
  for (const m of READY_TEXT_MOTIONS) {
    assert.ok(m.name.en && m.name['zh-CN']);
    const slot = m.slot!;
    assert.deepEqual(Object.keys(m.vars!).sort(), [`--${slot}`, `--${slot}-time`].sort());
    assert.ok(parseFloat(m.vars![`--${slot}-time`]!) >= .1);
    assert.ok(page.includes(`@keyframes ${m.vars![`--${slot}`]} {`), m.id);
  }
  assert.equal(READY_TEXT_MOTIONS.filter(m => m.slot === 'in').length, 8);
  assert.equal(READY_TEXT_MOTIONS.filter(m => m.slot === 'loop').length, 4);
  assert.equal(READY_TEXT_MOTIONS.filter(m => m.slot === 'out').length, 4);
  assert.match(page, /data-letter-in/);
});
