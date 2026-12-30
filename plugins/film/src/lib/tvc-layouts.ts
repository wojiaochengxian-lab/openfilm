/** Editable, offline commercial title layouts. No replacement copy, imported artwork, font or timeline edits. */
import { READY_LOOKS } from './ready-looks.ts';
import { styleRuns, textRuns, textVars, textWords, withLine, withRuns, withoutRunKeys } from './text-look.ts';

export type TvcRole = { size?: number; weight?: string; color?: string };
export interface TvcLayout {
  id: string;
  paint: string;
  name: { 'zh-CN': string; en: string };
  /** Example only; never copied into a project. */
  sample: { 'zh-CN': readonly string[]; en: readonly string[] };
  layout: Readonly<Record<string, string>>;
  roles: readonly TvcRole[];
}
const place = (align: string, weight: string, spacing: string, line: string, vertical = false): Record<string, string> => ({
  '--align': align, '--weight': weight, '--spacing': spacing, 'line-height': line,
  'writing-mode': vertical ? 'vertical-rl' : 'horizontal-tb',
  '--arc': '0', '--wrap': 'pre', '--italic': 'normal', 'text-transform': 'none', 'text-decoration': 'none',
});
/** Main line and supporting lines have independent font weights, sizes and ink. A one-line title stays full size. */
export const TVC_LAYOUTS: readonly TvcLayout[] = [
  { id: 'product-hero', paint: 'cinema-white', name: { 'zh-CN': '产品主标题', en: 'Product hero' },
    sample: { 'zh-CN': ['新品登场', '开启美好日常'], en: ['NEW ARRIVAL', 'Made for every day'] },
    layout: place('center', '800', '0.045em', '1.22'), roles: [{}, { size: .48, weight: '400', color: '#ecdfcb' }] },
  { id: 'luxury', paint: 'champagne', name: { 'zh-CN': '高级质感', en: 'Luxury editorial' },
    sample: { 'zh-CN': ['匠心之作', '细节见品质'], en: ['CRAFTED', 'Beauty in the details'] },
    layout: place('center', '600', '0.10em', '1.32'), roles: [{}, { size: .43, weight: '400', color: '#f6e8ce' }] },
  { id: 'metric', paint: 'tech-cyan', name: { 'zh-CN': '数字卖点', en: 'Key metric' },
    sample: { 'zh-CN': ['01', '核心亮点'], en: ['01', 'KEY FEATURE'] },
    layout: place('left', '900', '-0.015em', '1.08'), roles: [{}, { size: .44, weight: '500', color: '#e8f7ff' }] },
  { id: 'campaign', paint: 'campaign-red', name: { 'zh-CN': '活动促销', en: 'Campaign offer' },
    sample: { 'zh-CN': ['限时活动', '立即了解'], en: ['SPECIAL OFFER', 'Explore now'] },
    layout: place('center', '900', '0.01em', '1.12'), roles: [{}, { size: .52, weight: '700', color: '#fff5e5' }] },
  { id: 'editorial', paint: 'editorial-ivory', name: { 'zh-CN': '杂志型版式', en: 'Editorial masthead' },
    sample: { 'zh-CN': ['设计灵感', '生活研究所', '发现日常之美'], en: ['DESIGN NOTES', 'LIVING WELL', 'Thoughtful details'] },
    layout: place('left', '800', '0.035em', '1.12'), roles: [{ size: .44, weight: '500', color: '#dbc4a5' }, {}, { size: .46, weight: '400', color: '#f4efe4' }] },
  { id: 'interview', paint: 'label-dark', name: { 'zh-CN': '人物介绍', en: 'Interview lower third' },
    sample: { 'zh-CN': ['嘉宾姓名', '人物身份 / 职务'], en: ['GUEST NAME', 'Role / occupation'] },
    layout: place('left', '700', '0.025em', '1.20'), roles: [{}, { size: .46, weight: '400', color: '#d2dce7' }] },
  { id: 'vertical', paint: 'cinema-white', name: { 'zh-CN': '东方竖排', en: 'Vertical title' },
    sample: { 'zh-CN': ['东方意境'], en: ['EASTERN'] },
    layout: place('center', '600', '0.12em', '1.20', true), roles: [{}] },
  { id: 'outro', paint: 'midnight-badge', name: { 'zh-CN': '品牌片尾', en: 'Brand end card' },
    sample: { 'zh-CN': ['品牌名称', '一段品牌宣言'], en: ['BRAND NAME', 'Your closing message'] },
    layout: place('center', '700', '0.08em', '1.27'), roles: [{}, { size: .43, weight: '400', color: '#e1d2bb' }] },
];

export function tvcVars(layout: TvcLayout): Record<string, string> {
  const paint = READY_LOOKS.find(look => look.id === layout.paint);
  if (!paint) throw new Error(`Unknown TVC paint: ${layout.paint}`);
  return { ...paint.vars, ...layout.layout };
}

/** Ranges use the same Unicode code-point coordinates as editable text runs. Empty lines are preserved. */
function nonemptyLines(text: string): { from: number; to: number }[] {
  const chars = [...text], out: { from: number; to: number }[] = [];
  let from = 0;
  for (let i = 0; i <= chars.length; i++) {
    if (i < chars.length && chars[i] !== '\n') continue;
    const to = i > from && chars[i - 1] === '\r' ? i - 1 : i;
    if (chars.slice(from, to).join('').trim()) out.push({ from, to });
    from = i + 1;
  }
  return out;
}

function roleStyle(role: TvcRole): Record<string, string> {
  return { ...(role.size != null ? { fontSize: `${role.size}em` } : {}),
    ...(role.weight ? { fontWeight: role.weight } : {}), ...(role.color ? { color: role.color } : {}) };
}

/** A layout owns paint/layout/role styles; the creator's copy, chosen fonts, base size, animation and unrelated overrides stay. */
export function withTvcLayout(overrides: readonly unknown[] | undefined, layout: TvcLayout) {
  const next = withoutRunKeys(withLine(overrides, tvcVars(layout)), ['fontSize', 'fontWeight', 'color', 'fontStyle', 'textDecoration']);
  const words = textWords(next);
  if (!words) return next;
  const lines = nonemptyLines(words);
  if (lines.length < 2 || layout.roles.length < 2) return next;
  const length = [...words].length;
  let runs = textRuns(next);
  lines.forEach(({ from, to }, i) => {
    const role = layout.roles[Math.min(i, layout.roles.length - 1)]!;
    const style = roleStyle(role);
    if (Object.keys(style).length) runs = styleRuns(runs, length, from, to, style);
  });
  return withRuns(next, runs);
}

const runKey = (runs: ReturnType<typeof textRuns>) => JSON.stringify(runs.map(r => [r.from, r.to, Object.entries(r.style).sort(([a], [b]) => a.localeCompare(b))]));
/** Matching is based on the real editable settings, not an unrelated UI state. */
export function tvcLayoutOf(overrides: readonly unknown[] | undefined): string | null {
  const vars = textVars(overrides), runs = runKey(textRuns(overrides));
  return TVC_LAYOUTS.find(layout => Object.entries(tvcVars(layout)).every(([k, v]) => vars[k] === v)
    && runKey(textRuns(withTvcLayout(overrides, layout))) === runs)?.id ?? null;
}
