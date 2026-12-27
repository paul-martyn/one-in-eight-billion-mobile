// Карта активности: закрытая в ряду и раскрытая. Раскрытая вырастает из закрытой на том же месте.
import type { CSSProperties, KeyboardEvent } from 'react';
import type { Fx } from '../../../../adapters/viewModels';
import type { ActVM, StatFx } from '../../../../adapters/vm/acts';
import { t } from '../../../../i18n';
import { iconUrl } from '../../../../ui/activityIcons';
import { fitAll, fitSize } from '../../../../ui/frame/fit';
import { PersonPortrait } from '../../../../ui/people/PersonArt';
import { moneyParts } from '../../../../ui/Wallet';
import { FxChips } from '../../parts/StatChips';
import type { Card } from './actsCards';
import { OPEN_W } from './actsLayout';
import loopIcon from './img/loop.webp';

export function Pic({ src, className = 'ax-ic' }: { src: string; className?: string }) {
  return <img className={className} src={src} alt="" draggable={false} />;
}
/** Картинка дела или тот, с кем едут. */
export function Face({ card }: { card: Pick<Card, 'icon' | 'look'> }) {
  return card.look
    ? <span className="ax-who"><PersonPortrait look={card.look} size={72} frame="square" fallback={<Pic src={iconUrl(card.icon)} />} /></span>
    : <Pic src={iconUrl(card.icon)} />;
}
const fxList = (fx: StatFx): Fx => (['hl', 'h', 'sm', 'so'] as const).flatMap(k => (fx[k] ? [{ k, d: fx[k] }] : []));

/** Самое длинное слово задаёт кегль: слова не рвутся. */
const longest = (s: string) => s.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');
const MIN_NAME = 12;
function titleOf(c: Card, vis: number, sm: boolean, clear: number): { text: string; size: number } {
  const field = [vis - (sm ? 5 : 14), sm ? 13 : 15, MIN_NAME] as const;
  const fits = (s: string) => fitSize(s, [sm ? clear : field[0], 99, 1], 600) >= MIN_NAME;
  if (!sm) {
    const text = fits(longest(c.name)) ? c.name : c.short;
    return { text, size: fitSize(longest(text), field, 600) };
  }
  // На узкой карте не больше двух строк, поровну; полное название — если соседняя карта его не закрывает.
  const lines = [c.name, c.short].map(twoLines), text = lines[0]!.every(fits) ? lines[0]! : lines[1]!;
  return { text: text.join('\n'), size: fitAll(text, field, 600) };
}
function twoLines(s: string): string[] {
  const gaps = [...s.matchAll(/ /g)].map(m => m.index);
  if (!gaps.length) return [s];
  const cut = gaps.reduce((a, b) => (Math.abs(b - s.length / 2) < Math.abs(a - s.length / 2) ? b : a));
  return [s.slice(0, cut), s.slice(cut + 1)];
}
const CHIP_MIN = 10;
function Chip({ card, small = false, room }: { card: Card; small?: boolean; room: number }) {
  if (!card.chip) return null;
  const { text, tone, clock, year } = card.chip;
  const width = room - (small ? 6 : 14) - (clock && !small ? 13 : 0), weight = tone === 'term' ? 600 : 700;
  // Знак валюты стоит всегда. Без него — только длинное слово вместо знака («triệu đồng»), которому на узкой карте нет места.
  const tight = small && tone !== 'term' && !year && fitSize(text, [width, 13, 1], weight) < CHIP_MIN, word = tight ? moneyParts(text).num : text;
  return (
    <span className={`ax-chip is-${tone}`} style={{ fontSize: fitSize(word, [width, small ? 13 : 14, CHIP_MIN], weight) }}>
      {clock && !small ? <i className="ax-clock" /> : null}{word}
    </span>
  );
}
/** Пауза в тратах на хобби: общая для всех хобби. */
function PauseSwitch({ act, onToggle }: { act: ActVM; onToggle(): void }) {
  const on = !!act.pause?.on;
  return (
    <button type="button" className={`ax-rep is-pause ${on ? 'is-on' : ''}`} role="switch" aria-checked={on} onClick={onToggle}>
      <Pic src={iconUrl('hobpause')} /><span>{t('acts.pause')}</span><i className="ax-sw" />
    </button>
  );
}
export function RepeatSwitch({ act, label, onToggle }: { act: ActVM; label: string; onToggle(a: ActVM): void }) {
  const on = !!act.loop?.on;
  return (
    <button type="button" className={`ax-rep ${on ? 'is-on' : ''}`} role="switch" aria-checked={on} aria-label={t(`acts.repeat.${act.loop!.every}`)} onClick={() => onToggle(act)}>
      <Pic src={loopIcon} /><span>{label}</span><i className="ax-sw" />
    </button>
  );
}

export type HandCardProps = {
  card: Card;
  index: number | undefined;
  on: boolean;
  off: boolean;
  small: boolean;
  /** Ширина закрытой карты, сколько её видно и насколько её закрывает соседняя. */
  w: number;
  vis: number;
  over: number;
  shake: boolean;
  ready: boolean;
  style: CSSProperties;
  fx: StatFx;
  onDo(c: Card): void;
  onToggle(c: Card): void;
  onRepeat(a: ActVM): void;
  onPause(): void;
};

export function HandCard({ card: c, index, on, off, small, w, vis, over, shake, ready, style, fx, onDo, onToggle, onRepeat, onPause }: HandCardProps) {
  const title = on ? null : titleOf(c, vis, small, w - over * 2);
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    onToggle(c);
  };
  const cls = ['ax-card', `is-${c.suit}`, `st-${c.st}`, on && 'is-on', off && 'is-off', small && 'is-sm', c.box && 'is-box', shake && 'is-shaking', ready && 'is-ready'].filter(Boolean).join(' ');
  return (
    <div className={cls} data-id={c.id} data-i={index} role="button" tabIndex={index === undefined ? -1 : 0} aria-expanded={c.box ? undefined : on} aria-label={c.name} onKeyDown={onKey} style={style}>
      <div className="ax-card__in">
        {title ? (
          <div className="ax-shut">
            <div className="ax-art"><Face card={c} /></div>
            <b className="ax-shut__name" style={{ fontSize: title.size }}>{title.text}</b>
            <Chip card={c} small={small} room={small ? Math.min(vis, w - over * 2) : w - 6} />
          </div>
        ) : c.act ? (
          <div className="ax-open" style={{ width: OPEN_W, '--ax-from': w / OPEN_W } as CSSProperties}>
            <div className="ax-open__head"><div className="ax-art"><Face card={c} /></div><b style={{ fontSize: fitSize(longest(c.name), [134, 20, 15]) }}>{c.name}</b></div>
            <div className="ax-open__body">
              <FxChips fx={fxList(fx)} className="ax-fx" />
              <p>{c.desc}</p>
              {c.act.loop ? <RepeatSwitch act={c.act} label={t(`acts.loop.${c.act.loop.every}`)} onToggle={onRepeat} /> : null}
              {c.act.loop?.on && !c.act.loop.free ? <small className="ax-rule">{t(`acts.rule.${c.act.loop.rule}`)}</small> : null}
              {c.act.pause ? <PauseSwitch act={c.act} onToggle={onPause} /> : null}
              <button type="button" className={`ax-do st-${c.st} ${c.st === 'wait' || !c.chip ? 'is-plain' : ''} ${c.st === 'lock' && c.act.poor ? 'is-poor' : ''}`} onClick={() => onDo(c)}>
                <span>{c.go}</span>
                {c.st === 'wait' ? null : <Chip card={c} room={112} />}
              </button>
            </div>
          </div>
        ) : null}
        {c.st === 'done' ? <span className="ax-ok" style={{ right: on ? 9 : small ? 5 + over : 5 }} /> : null}
        {!on && c.loop ? <img className="ax-loop" src={loopIcon} alt="" draggable={false} /> : null}
      </div>
    </div>
  );
}
