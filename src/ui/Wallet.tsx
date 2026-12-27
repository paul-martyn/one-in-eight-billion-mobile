// Кошелёк: деньги героя на всех экранах жизни выглядят одинаково. Значение — готовая строка движка (wonStr), здесь
// только вид: число и знак валюты разными цветами, долг красным кошельком. spent — трата, которая выпадает снизу.
import { t } from '../i18n';
import { fitSize, useFontsReady } from './frame/fit';
import './wallet.css';

/** «-$1,2 млн» → минус, число и знак валюты с той стороны, где его пишет страна. */
export function moneyParts(value: string): { minus: boolean; num: string; mark: string; front: boolean } {
  const minus = /^\s*[-−]/.test(value), s = value.trim().replace(/^[-−]\s*/, '');
  const front = s.match(/^[^\d]+(?=\d)/)?.[0];
  if (front) return { minus, num: s.slice(front.length), mark: front.trim(), front: true };
  const back = s.match(/^(.*\S)\s+([^\s\d]+)$/) ?? s.match(/^(.*\d)([^\s\d.,]+)$/);
  return back ? { minus, num: back[1]!, mark: back[2]!, front: false } : { minus, num: s, mark: '', front: false };
}

export function Wallet({ value, spent = null, beat = 0, width = 79, className = '' }: {
  value: string;
  /** Сумма последней траты; beat — её номер, с новым номером кошелёк вздрагивает. */
  spent?: string | null;
  beat?: number;
  /** Сколько места у суммы вместе со знаком, единиц кадра. */
  width?: number;
  className?: string;
}) {
  useFontsReady();
  const { minus, num, mark, front } = moneyParts(value);
  const sum = `${minus ? '−' : ''}${num}`;
  const cur = mark ? <i className="wallet__cur">{mark}</i> : null;
  return (
    <span className={`wallet ${minus ? 'is-debt' : ''} ${className}`} role="img" aria-label={`${t('life.plate.money')}: ${value}`}>
      <span key={beat} className={`wallet__body ${beat ? 'is-hit' : ''}`} style={{ fontSize: fitSize(`${sum}${mark}`, [width - 3, 16, 12]) }}>
        <i className="wallet__blush" />
        <i className="wallet__clasp" />
        {front ? <span className="wallet__sum">{minus ? '−' : ''}{cur}{num}</span> : <>{sum}{cur}</>}
      </span>
      {spent ? <em key={`s${beat}`} className="wallet__spent">−{spent}</em> : null}
    </span>
  );
}
