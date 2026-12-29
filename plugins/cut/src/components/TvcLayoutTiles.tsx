import React from 'react';
import { useLanguage, useT } from 'openfilm/studio/react';
import { TVC_LAYOUTS, tvcVars, type TvcLayout, type TvcRole } from '@openfilm/film/page';
import { Tile, Tiles } from './inspector-fields';

/** Compact typographic samples. Copy remains the user's; the tile writes real editable layout variables and runs. */
function LayoutSample({ layout, chinese }: { layout: TvcLayout; chinese: boolean }) {
  const vars = tvcVars(layout);
  const lines = layout.sample[chinese ? 'zh-CN' : 'en'];
  const vertical = vars['writing-mode'] === 'vertical-rl';
  const align = vars['--align'] === 'left' ? 'flex-start' : 'center';
  return (
    <span aria-hidden className="absolute inset-0 grid place-items-center overflow-hidden bg-gradient-to-br from-[#262d37] to-[#11151c] [container-type:size]">
      <span style={{
        display: 'flex', flexDirection: vertical ? 'row' : 'column', justifyContent: 'center', alignItems: align,
        width: 'max-content', maxWidth: '94%', padding: vars['--box-pad'], borderRadius: vars['--box-radius'], background: vars['--box'],
        fontFamily: "PingFang SC, Noto Sans SC, sans-serif", fontSize: chinese ? 'min(17cqh, 13cqw)' : 'min(15cqh,8cqw)',
        lineHeight: vars['line-height'], letterSpacing: vars['--spacing'], fontWeight: vars['--weight'],
        writingMode: vertical ? 'vertical-rl' : 'horizontal-tb',
      }}>
        {lines.map((line, i) => {
          const role: TvcRole = layout.roles[Math.min(i,layout.roles.length - 1)] ?? {};
          const fill = !role.color && vars['--fill'] !== 'none';
          return <span key={i} style={{
            fontSize: role.size == null ? '1em' : `${role.size}em`, fontWeight: role.weight ?? vars['--weight'],
            color: role.color ?? vars['--color'], ...(fill ? { background: vars['--fill'], WebkitBackgroundClip: 'text', backgroundClip: 'text' } : {}),
            textAlign: vars['--align'] === 'left' ? 'left' : 'center', whiteSpace: 'nowrap',
            WebkitTextStroke: fill ? '0' : `${vars['--stroke']} ${vars['--stroke-color']}`, paintOrder: 'stroke fill',
            textShadow: fill ? 'none' : vars['--shadow'], filter: vars['--glow'],
          }}>{line}</span>;
        })}
      </span>
    </span>
  );
}

export function TvcLayoutTiles({ on, onPick }: { on: string | null; onPick: (layout: TvcLayout) => void }) {
  const t = useT(), chinese = useLanguage() === 'zh-CN';
  return (
    <Tiles cols={2} ratio={1.7} label={t('plugin.cut.textInspector.tvcLayouts')} data-tvc-layouts="">
      {TVC_LAYOUTS.map(layout => (
        <Tile key={layout.id} data-tvc-layout={layout.id} label={layout.name[chinese ? 'zh-CN' : 'en']} on={on === layout.id} onPick={() => onPick(layout)}>
          <LayoutSample layout={layout} chinese={chinese} />
        </Tile>
      ))}
    </Tiles>
  );
}
