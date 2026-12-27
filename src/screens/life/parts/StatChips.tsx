// Значки статов по дизайн-коду (холст, страница «Дизайн-код», v350): у значка изменения сначала число, потом значок
// стата; цвет — по знаку (плюс зелёный, минус красный), стат узнаётся по значку. Порядок всегда: здоровье → счастье → знания → отношения. Деньги — не стат: они числом, без значка.
import { Fragment } from 'react';
import { t } from '../../../i18n';
import type { Fx, MoneyVM } from '../../../adapters/viewModels';
import type { AnswerFx } from '../../../adapters/vm/answers';
import type { StatKey } from '../../../ui/components';
import { MINI, MINI_STAT } from '../../../ui/miniIcons';
import { fxText, STAT_LABEL } from './lifeHooks';

/** «+3» / «−4» (минус U+2212). */
export const signed = (d: number) => (d > 0 ? `+${d}` : `−${Math.abs(d)}`);
const ORDER: StatKey[] = ['hl', 'h', 'sm', 'so'];

/** Значок стата: мини-версия той же иконки, что стоит шкалой наверху. */
export const StatGlyph = ({ k, size = 14 }: { k: StatKey; size?: number }) => (
  <img className="sc-glyph" src={MINI_STAT[k]} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
);
/** Стрелка «растёт / падает» — мини-иконка. */
const FxArrow = ({ up }: { up: boolean }) => <img className="sa-arrow" src={up ? MINI.up : MINI.down} alt="" aria-hidden="true" draggable={false} />;

/**
 * Строка фокуса (холст 17.11): куда ведёт стат за год — словами со стрелками, без чисел: «Счастье ↓ · Знания ↑↑».
 * ↑ / ↓ — на 1–2 в год, ↑↑ / ↓↓ — на 3 и больше (FOCUS[k].e движка). Порядок статов — как в дизайн-коде. Для экранного
 * диктора — те же изменения числом (скрытый текст), стрелки и слова скрыты.
 */
export function FxArrows({ fx }: { fx: Fx }) {
  const list = ORDER.flatMap(k => fx.filter(f => f.k === k && f.d !== 0));
  if (!list.length) return null;
  return (
    <span className="sa-line">
      <span className="sr-only">{list.map(f => fxText(f.k, f.d)).join(', ')}</span>
      {list.map((f, i) => (
        <Fragment key={f.k}>
          {/* Точка — отдельно от стата: при переносе остаётся в конце строки, стат целиком уходит на следующую. */}
          {i > 0 && <span className="sa-sep" aria-hidden="true">·</span>}
          <span className="sa-item" aria-hidden="true">
            <span>{t(STAT_LABEL[f.k])}</span>
            <span className="sa-arrows">
              {Array.from({ length: Math.abs(f.d) >= 3 ? 2 : 1 }, (_, j) => <FxArrow key={j} up={f.d > 0} />)}
            </span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** Сумма в журнале — просто число, цвет по знаку, без подложки и значка (единый вид денег, 25.12). */
export function MoneyChip({ money }: { money: MoneyVM }) {
  return <b className={`sc-money ${money.up ? 'is-up' : 'is-down'}`} aria-label={t('life.card.money', { v: money.v })}>{money.v}</b>;
}

/** Что даст ответ: те же значки, что в журнале; числа ядро не назвало — стрелка вместо числа. */
export function AnswerChips({ fx }: { fx: AnswerFx[] }) {
  const list = ORDER.flatMap(k => fx.filter(f => f.k === k));
  if (!list.length) return null;
  return (
    <span className="sc-row">
      {list.map(f => (
        <span key={f.k} className={`sc-chip ${f.up ? 'is-up' : 'is-down'}`}>
          <span className="sr-only">{f.n === null ? `${t(STAT_LABEL[f.k])} ${f.up ? '↑' : '↓'}` : fxText(f.k, f.up ? f.n : -f.n)}</span>
          {f.n === null ? <FxArrow up={f.up} /> : <span aria-hidden="true">{f.up ? '+' : '−'}{f.n}</span>}
          <StatGlyph k={f.k} />
        </span>
      ))}
    </span>
  );
}

/** Ряд значков изменений («+3 ❤»): число и значок, цвет по знаку; в конце — деньги, если есть. */
export function FxChips({ fx, money = null, className = '' }: { fx: Fx; money?: MoneyVM | null; className?: string }) {
  const list = ORDER.flatMap(k => fx.filter(f => f.k === k && f.d !== 0));
  if (!list.length && !money) return null;
  return (
    <ul className={`sc-row ${className}`}>
      {list.map(f => (
        <li key={f.k} data-fx={f.k} className={`sc-chip ${f.d > 0 ? 'is-up' : 'is-down'}`} aria-label={fxText(f.k, f.d)}>
          <span aria-hidden="true">{signed(f.d)}</span>
          <StatGlyph k={f.k} />
        </li>
      ))}
      {money ? <li className="sc-li"><MoneyChip money={money} /></li> : null}
    </ul>
  );
}
