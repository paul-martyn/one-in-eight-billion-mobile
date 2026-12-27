// Общие части экрана решений: текст ситуации с подсказкой «Как в мире» и величина рядом с ответом.
import { useLayoutEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';
import type { AnswerValue, AnswerVM } from '../../../adapters/vm/answers';
import { useBack } from '../../../flow/useBack';
import { AnswerChips } from '../parts/StatChips';
import { BangSticker } from '../../../ui/BangSticker';
import { GlobeArt, NoteGlyph } from './art';

export type Question = { id: string; title: string; body: string; note: string; fact: string; famLine: string };

/** Деньги — число с цветом по знаку, период светлее; доходность — бирюзовым; шанс — тремя точками. */
export function Value({ value }: { value: AnswerValue }) {
  if (value.type === 'chance') {
    return (
      <span className={`dc-chance dc-chance--${value.level}`} role="img" aria-label={t(`life.dec.chance.${value.level}`)}><i /><i /><i /></span>
    );
  }
  if (value.type === 'percent') return <span className="dc-val is-percent"><b>{value.text}{'\u00a0%'}</b><i>{t('life.dec.perYear')}</i></span>;
  const sign = value.dir > 0 ? '+' : value.dir < 0 ? '−' : '';
  return (
    <span className={`dc-val${value.dir > 0 ? ' is-up' : value.dir < 0 ? ' is-down' : ''}`}>
      <b>{sign}{value.text}</b>
      {value.per ? <i>{t(value.per === 'year' ? 'life.dec.perYear' : 'life.dec.perMonth')}</i> : null}
    </span>
  );
}

/** С заглавной буквы; стрелка не липнет к слову. */
export const capital = (s: string) => (s.charAt(0).toUpperCase() + s.slice(1)).replace(/(\S)([↑↓])/g, '$1\u00a0$2');

/** Строка ответа: подпись и величина. */
export const Row = ({ a }: { a: AnswerVM }) => <><b className="dc-label">{a.label}</b>{a.value ? <Value value={a.value} /> : null}</>;

/** Кроме самой подписи об ответе есть что сказать. */
export const hasMore = (a: AnswerVM) => a.notes.length > 0 || a.fx.length > 0 || a.later.length > 0;

/** Показатели ответа: что даётся сразу и, отдельно, что копится годами. */
export function Effects({ a }: { a: AnswerVM }) {
  return (
    <>
      <AnswerChips fx={a.fx} />
      {a.later.length ? <span className="dc-later"><span>{t('life.dec.later')}</span><AnswerChips fx={a.later} /></span> : null}
    </>
  );
}

/** Вопрос и ситуация целиком: простой текст, без панели; пояснение — сноской, как справка в записи журнала. */
export function Situation({ q, titleId, onHint }: { q: Question; titleId: string; onHint: (from: HTMLElement) => void }) {
  const [seen, setSeen] = useState(false);
  return (
    <div className="dc-q">
      <div className="dc-q__head">
        <h2 id={titleId}>{q.title}</h2>
        {q.fact ? (
          <button type="button" className={`dc-globe${seen ? ' is-seen' : ''}`} aria-label={t('life.dec.world')} onClick={e => { setSeen(true); onHint(e.currentTarget); }}>
            <GlobeArt /><span className="dc-globe__bang" aria-hidden="true"><BangSticker /></span>
          </button>
        ) : null}
      </div>
      {q.body ? <p className="dc-q__body">{q.body}</p> : null}
      {q.famLine ? <p className="dc-q__fam">{q.famLine}</p> : null}
      {q.note ? <p className="dc-q__note"><NoteGlyph /><span>{q.note}</span></p> : null}
    </div>
  );
}

/** Источник в скобках в конце справки: «… (ВОЗ, 2020)». */
const SOURCE = /^(.*?)\s*\(([^()]*\d{4}[^()]*)\)$/s;
const EDGE = 7, GAP = 12, TAIL = 38;

/** Подсказка «Как в мире»: бабл с носиком у значка Земли, экран под ним темнее; любое нажатие закрывает. */
export function WorldHint({ fact, from, onClose }: { fact: string; from: HTMLElement; onClose: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [lift, setLift] = useState<{ x: number; y: number } | null>(null);
  useBack(onClose, { layer: 'dialog' });
  useLayoutEffect(() => {
    const el = ref.current, root = el?.offsetParent as HTMLElement | null;
    if (!el || !root) return;
    const R = root.getBoundingClientRect(), k = R.width / root.offsetWidth || 1, b = from.getBoundingClientRect();
    const at = { x: (b.left - R.left) / k, y: (b.top - R.top) / k, w: b.width / k, h: b.height / k };
    const w = el.offsetWidth, h = el.offsetHeight, cx = at.x + at.w / 2;
    const below = root.offsetHeight - at.y - at.h - h - GAP >= 8;
    const x = Math.max(EDGE, Math.min(root.offsetWidth - EDGE - w, cx - w / 2));
    el.style.left = `${x}px`;
    el.style.top = `${below ? at.y + at.h + GAP : Math.max(8, at.y - h - GAP)}px`;
    el.style.setProperty('--tail', `${Math.max(TAIL, Math.min(w - TAIL, cx - x))}px`);
    el.classList.toggle('is-above', !below);
    setLift({ x: at.x, y: at.y });
    el.focus({ preventScroll: true });
    return () => from.focus({ preventScroll: true });
  }, [from]);
  const m = fact.match(SOURCE);
  return (
    <div className="dc-veil" onClick={onClose}>
      {lift ? <span className="dc-globe dc-globe--lift is-seen" style={{ left: lift.x, top: lift.y }} aria-hidden="true"><GlobeArt /></span> : null}
      <div ref={ref} className="dc-hint" role="dialog" aria-modal="true" aria-label={t('life.dec.world')} tabIndex={-1}>
        <b className="dc-hint__title">{t('life.dec.world')}</b>
        <p>{m ? m[1] : fact}</p>
        {m ? <p className="dc-hint__src">{m[2]}</p> : null}
        <svg className="dc-hint__tail" width="34" height="18" viewBox="0 0 40 18" preserveAspectRatio="none" aria-hidden="true">
          <path d="M2 18V15C11 15 14 3.5 20 3.5S29 15 38 15V18Z" fill="var(--color-paper)" />
          <path d="M1 15C11 15 14 3.5 20 3.5S29 15 39 15" fill="none" stroke="var(--color-line)" strokeWidth="2" />
        </svg>
      </div>
    </div>
  );
}
