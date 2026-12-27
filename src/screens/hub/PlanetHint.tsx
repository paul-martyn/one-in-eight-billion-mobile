// Подсказка о странах: спрятана за кнопкой «?» у планеты, её же открывает сама игра (openPlanetHint,
// например в обучении). Планета под ней живая: её можно крутить, а нажатие на неё подсказку закрывает.
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { t } from '../../i18n';
import { useBack } from '../../flow/useBack';
import { planetBus, usePlanetEvents } from '../../ui/planet/bus';
import { useTapBounce } from '../../ui/tapBounce';
import type { Place } from '../layouts';
import './hint.css';

/** Открыть подсказку из сценария игры. */
export const openPlanetHint = () => planetBus.emit('hint', 'open');

const W = 304;
/** Радиус планеты — доля стороны её места (planetCore: s / 2 − 0,06 s). */
const RADIUS = 0.44;
/** Палец сдвинулся меньше — это нажатие, больше — планету крутят (как в planetCore). */
const TAP_PX = 8;

export function PlanetHint({ planet, active }: { planet: Place; active: boolean }) {
  const [open, setOpen] = useState(false);
  const tap = useTapBounce();
  const hide = useCallback(() => setOpen(false), []);
  useEffect(() => { if (!active) setOpen(false); }, [active]);
  usePlanetEvents(type => { if (type === 'hint') setOpen(true); }, active);
  useBack(() => { hide(); }, { layer: 'dialog', enabled: open });
  useEffect(() => {
    if (!open) return;
    let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { from = (e.target as Element).tagName === 'CANVAS' ? { x: e.clientX, y: e.clientY } : null; };
    const up = (e: PointerEvent) => {
      if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < TAP_PX) hide();
      from = null;
    };
    addEventListener('pointerdown', down, true);
    addEventListener('pointerup', up, true);
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointerup', up, true); };
  }, [open, hide]);

  const { cx, cy } = planet, r = planet.size * RADIUS;
  const line = t('hub.hint.line'), accent = t('hub.hint.accent');
  return (
    <>
      <button type="button" className="hub-ask hub__mid" style={{ left: cx + r - 14, top: cy + r - 26 }} aria-label={t('hub.hint.open')} aria-expanded={open} onPointerDown={tap.onPointerDown} onClick={() => setOpen(o => !o)}>
        <span className={`hub-ask__face ${tap.className}`} aria-hidden="true">?</span>
      </button>
      {open && (
        <div className="hub-hint" data-hit="" role="dialog" aria-label={`${line} ${accent}`} onClick={hide} style={{ width: W, left: cx - W / 2 + 28, top: cy + r + 27, '--hint-x': `${W / 2 + r - 20}px` } as CSSProperties}>
          <svg className="hub-hint__tail" width="38" height="18" viewBox="0 0 40 18" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 18V15C11 15 14 3.5 20 3.5S29 15 38 15V18Z" fill="var(--color-act-thought)" />
            <path d="M1 15C11 15 14 3.5 20 3.5S29 15 39 15" fill="none" stroke="var(--color-act-line)" strokeWidth="2" />
          </svg>
          <p>{line}</p>
          <p className="hub-hint__accent">{accent}</p>
        </div>
      )}
    </>
  );
}
