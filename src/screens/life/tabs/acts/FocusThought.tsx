// Фокус года: герой о нём думает. Мысль — карточка у головы, по нажатию вокруг героя расходятся плитки.
import type { CSSProperties } from 'react';
import type { LifeVM } from '../../../../adapters/viewModels';
import { t, tOr } from '../../../../i18n';
import { focusIcon, iconUrl } from '../../../../ui/activityIcons';
import { fitSize } from '../../../../ui/frame/fit';
import { FRAME_W } from '../../../../ui/frame/Frame';
import { focusSpots, MID, THOUGHT_AT, THOUGHT_UP, type HeroBox, type Stage } from './actsLayout';
import { Pic } from './HandCard';
import flagIcon from './img/flag.webp';

/** Плитки: in — раскрыты, chose — выбранная подпрыгивает, out — гаснут. */
export type FocusStep = false | 'in' | 'chose' | 'out';
type Option = LifeVM['focus']['options'][number];

const nameOf = (o: Pick<Option, 'k' | 'name'>) => tOr(`acts.f.${o.k}`, o.name);
const longest = (s: string) => s.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');
function Tile({ icon, name, room, most = 14 }: { icon: string; name: string; room: number; most?: number }) {
  return <><Pic src={icon} /><b style={{ fontSize: fitSize(longest(name), [room, most, 12]) }}>{name}</b></>;
}

/** Подписи в мысли на экране не мельче, пока слово помещается. */
const TEXT_MIN = 11;

export function FocusThought({ hero, current, hidden, quick, onOpen }: { hero: HeroBox; current: Option | null; hidden: boolean; quick: boolean; onOpen(): void }) {
  // Два шарика от головы вправо вверх, третий растянут в карточку.
  // Вся мысль нарисована под рослого героя и масштабируется от точки у головы вместе с ним.
  const x = MID + hero.half * 0.86, y = hero.head + hero.vis * THOUGHT_AT, k = hero.think;
  const left = Math.min(x - 2, x + (FRAME_W - 8 - x) / k - 104), least = TEXT_MIN / k;
  const dots = [[x + 5, y - 2, 8], [x + 14, y - 14, 13]] as const;
  const name = current ? nameOf(current) : t('acts.focusNone');
  return (
    <div className={`ax-mind ${hidden ? 'is-hidden' : ''} ${quick ? 'is-quick' : ''}`} style={{ transform: `scale(${k})`, transformOrigin: `${x}px ${y}px` }}>
      {dots.map(([cx, cy, d], i) => (
        <i key={d} style={{ left: cx - d / 2, top: cy - d / 2, width: d, height: d, '--ax-in': 1.6 + i, '--ax-out': 1.4 - i * 0.6 } as CSSProperties} />
      ))}
      <button type="button" className="ax-aim" tabIndex={hidden ? -1 : 0} aria-hidden={hidden || undefined} aria-label={t('acts.focusAria', { name: current?.name ?? name })} onClick={onOpen} style={{ left, top: y - THOUGHT_UP }}>
        <small style={{ fontSize: fitSize(t('acts.focus'), [96, Math.max(13.5, least), 11], 600) }}>{t('acts.focus')}</small>
        <span className="ax-aim__body"><Tile icon={current ? iconUrl(focusIcon(current.k)) : flagIcon} name={name} room={94} most={Math.max(14, least)} /></span>
      </button>
    </div>
  );
}

export function FocusTiles({ stage, hero, options, on, onPick }: { stage: Stage; hero: HeroBox; options: Option[]; on: string | null; onPick(k: string): void }) {
  const { size, cy, at } = focusSpots(stage, hero, options.length);
  return (
    <div className="ax-tiles" role="group" aria-label={t('acts.focus')}>
      {options.map((o, i) => {
        const [dx, y] = at[i] ?? [0, cy], x = MID + dx;
        return (
          <button key={o.k} type="button" className={`ax-tile ${o.k === on ? 'is-on' : ''}`} aria-label={o.name} aria-pressed={o.k === on} onClick={() => onPick(o.k)}
            style={{ left: x - size / 2, top: y - size / 2, width: size, height: size, '--ax-fx': `${MID - x}px`, '--ax-fy': `${cy - y}px`, '--ax-n': i } as CSSProperties}>
            <Tile icon={iconUrl(focusIcon(o.k))} name={nameOf(o)} room={size - 8} />
          </button>
        );
      })}
    </div>
  );
}
