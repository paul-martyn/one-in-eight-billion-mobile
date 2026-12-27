// Подсказка о странах: спрятана за кнопкой «?» у планеты, её же открывает сама игра (openPlanetHint,
// например в обучении). Планета под ней живая: её можно крутить, а нажатие на неё подсказку закрывает.
import { useCallback, useEffect, useState } from 'react';
import { t } from '../../i18n';
import { useBack } from '../../flow/useBack';
import { planetBus, usePlanetEvents } from '../../ui/planet/bus';
import { fitAll, useFontsReady, type Field } from '../../ui/frame/fit';
import { GameIcon } from '../../ui/gameIcons';
import { useTapBounce } from '../../ui/tapBounce';
import type { Place } from '../layouts';
import './hint.css';

/** Открыть подсказку из сценария игры. */
export const openPlanetHint = () => planetBus.emit('hint', 'open');

/** Каждый пункт — ровно одна строка: длинный перевод уменьшает кегль всем трём. */
const LINE_FIT: Field = [282, 13, 12];
/** Облачко выступает вправо от середины «?», чтобы хвост не попал на скругление. */
const RIGHT_OF_ASK = 38;
/** Радиус планеты — доля стороны её места (planetCore: s / 2 − 0,06 s). */
const RADIUS = 0.44;
/** Палец сдвинулся меньше — это нажатие, больше — планету крутят (как в planetCore). */
const TAP_PX = 8;

export function PlanetHint({ planet, frameH, active }: { planet: Place; frameH: number; active: boolean }) {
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
  useFontsReady();
  const lines = [t('hub.hint.catch'), t('hub.hint.country'), t('hub.hint.choose')];
  const size = fitAll(lines, LINE_FIT, 600), askX = cx + r + 8;
  return (
    <>
      <button type="button" className="hub-ask hub__mid" style={{ left: cx + r - 14, top: cy + r - 26 }} aria-label={t('hub.hint.open')} aria-expanded={open} onPointerDown={tap.onPointerDown} onClick={() => setOpen(o => !o)}>
        <span className={`hub-ask__face ${tap.className}`} aria-hidden="true"><GameIcon name="hint" size={25} /></span>
      </button>
      {open && (
        <div className="hub-hint" data-hit="" role="dialog" aria-label={t('hub.hint.open')} onClick={hide} style={{ right: 393 - askX - RIGHT_OF_ASK, bottom: frameH - (cy + r - 34), fontSize: size }}>
          <ul>{lines.map(x => <li key={x}><i aria-hidden="true" />{x}</li>)}</ul>
          <svg className="hub-hint__tail" width="30" height="14" viewBox="0 0 40 18" preserveAspectRatio="none" aria-hidden="true" style={{ right: RIGHT_OF_ASK - 17 }}>
            <path d="M2 0V3C11 3 14 14.5 20 14.5S29 3 38 3V0Z" fill="var(--color-act-thought)" />
            <path d="M1 3C11 3 14 14.5 20 14.5S29 3 39 3" fill="none" stroke="var(--color-act-line)" strokeWidth="2.4" />
          </svg>
        </div>
      )}
    </>
  );
}
