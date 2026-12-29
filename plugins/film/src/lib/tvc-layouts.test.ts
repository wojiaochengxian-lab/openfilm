import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TVC_LAYOUTS, tvcVars, withTvcLayout, tvcLayoutOf } from './tvc-layouts.ts';
import { textVars, textWords, textRuns, withWords, withLine, withRuns, runValue, TEXT_DEFAULTS } from './text-look.ts';

const get = (id: string) => TVC_LAYOUTS.find(l => l.id === id)!;
const clip = withWords(withLine([{ at: '.other', style: { opacity: '0.5' } }], {
  '--font': 'My Font', '--size': '39vh', '--in': 'fade', '--in-time': '0.8s', '--clip-length': '7s', '--arc': '28',
}), '新产品✨\n独特价值\n第三行');

test('eight layouts have bilingual names, sample and valid paint; never own font, size, timing or motion', () => {
  assert.equal(TVC_LAYOUTS.length, 8);
  assert.equal(new Set(TVC_LAYOUTS.map(l=>l.id)).size, 8);
  for (const l of TVC_LAYOUTS) {
    assert.ok(l.name.en && l.name['zh-CN'] && l.sample.en.length);
    const vars = tvcVars(l);
    for (const k of Object.keys(vars)) assert.ok(k in TEXT_DEFAULTS, k);
    for (const key of ['--font', '--size', '--in', '--loop', '--out', '--clip-length']) assert.ok(!(key in vars), key);
    const after = withTvcLayout(clip, l);
    assert.equal(textWords(after), textWords(clip));
    for (const k of ['--font', '--size', '--in', '--in-time', '--clip-length']) assert.equal(textVars(after)[k], textVars(clip)[k]);
    assert.deepEqual(after.find(o=>o.at==='.other'), clip.find(o=>o.at==='.other'));
    assert.equal(tvcLayoutOf(after), l.id);
  }
});

test('a product template sets two-level type without changing the copy or emoji coordinates', () => {
  const after = withTvcLayout(clip, get('product-hero')), runs = textRuns(after);
  assert.deepEqual(runs.map(r=>[r.from,r.to,r.style.fontSize]), [[5,9,'0.48em'],[10,13,'0.48em']]);
  assert.equal(runValue(runs, 13, 0, 4, 'fontSize', '1em'), '1em');
  assert.equal(runValue(runs, 13, 5, 9, 'fontWeight', '800'), '400');
});
test('editorial uses a small eyebrow, a large middle headline, and a small closing line', () => {
  const after = withTvcLayout(withWords([], '栏目\n品牌主标题\n说明'), get('editorial'));
  assert.deepEqual(textRuns(after).map(r=>[r.from,r.to,r.style.fontSize]), [[0,2,'0.44em'],[9,11,'0.46em']]);
});
test('single-line or empty text remains unchanged and uses full-size title settings', () => {
  const after = withTvcLayout(withWords([], '标题'), get('editorial'));
  assert.equal(textWords(after),'标题');
  assert.deepEqual(textRuns(after),[]);
  assert.equal(textVars(after)['--weight'],'800');
  assert.equal(textWords(withTvcLayout([],get('product-hero'))), null);
});
test('existing character fonts are preserved while previous role styles are replaced', () => {
  const original = withRuns(clip,[{from:5,to:9,style:{fontFamily:'Custom',fontSize:'2em',color:'#000000'}}]);
  const after = withTvcLayout(original,get('luxury'));
  assert.equal(runValue(textRuns(after),13,5,9,'fontFamily',''), 'Custom');
  assert.equal(runValue(textRuns(after),13,5,9,'fontSize',''), '0.43em');
  assert.equal(runValue(textRuns(after),13,5,9,'color',''), '#f6e8ce');
});
test('reapplying does not stack styles; another layout clears old role styles and resets vertical layout', () => {
  const x = withTvcLayout(clip,get('luxury'));
  assert.deepEqual(withTvcLayout(x,get('luxury')),x);
  const vertical = withTvcLayout(x,get('vertical'));
  assert.equal(textVars(vertical)['writing-mode'],'vertical-rl');
  assert.deepEqual(textRuns(vertical),[]);
  const horizontal = withTvcLayout(vertical,get('metric'));
  assert.equal(textVars(horizontal)['writing-mode'],'horizontal-tb');
  assert.equal(tvcLayoutOf(horizontal),'metric');
});
test('blank lines and CRLF do not consume a hierarchy role', () => {
  const words = '\n标题\r\n\n说明✨';
  const after = withTvcLayout(withWords([],words),get('product-hero'));
  assert.equal(textWords(after),words);
  assert.deepEqual(textRuns(after).map(r=>[r.from,r.to]),[[6,9]]);
});
