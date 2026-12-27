// Одна карта на большом круге с центром под экраном. come — откуда карта приходит, leave — куда уходит; пока уходит,
// она начинает с того места, где стоит сейчас. from — поза стопки: карта группы вырастает из неё и складывается обратно.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { isReducedMotion } from '../../../../ui/motionPrefs';
import { ARC_R, layerOf, MID, type Slot } from './actsLayout';

export type Move = {
  /** Угол на круге и сдвиг вниз. */
  a: number;
  y?: number;
  /** Прозрачность на дальнем конце. */
  o?: number;
  d: number;
  w: number;
  e: string;
  from?: Slot;
  /** Приходит: видна уже на 40 % пути. */
  early?: boolean;
  /** Уходит: гаснет в самом конце. */
  late?: boolean;
};

const place = (a: number, y = 0) => `rotate(${a}deg) translateY(${y}px)`;

export function Arc({ slot, bottom, i, on, come, leave, children }: { slot: Slot; bottom: number; /** Место в ряду и раскрыта ли карта: из них получается слой. */ i: number; on: boolean; come: Move | null; leave: Move | null; children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const run = useRef<Animation[]>([]);
  const first = useRef(come);

  const play = (q: Move, frames: Keyframe[], back: boolean) => {
    const el = ref.current!, card = el.firstElementChild as HTMLElement | null;
    const timing: KeyframeAnimationOptions = { duration: q.d, delay: q.w, easing: q.e, fill: back ? 'both' : 'backwards' };
    run.current.forEach(a => a.cancel());
    run.current = [el.animate(frames, timing)];
    const z0 = q.from, p = slot;
    if (!z0 || !card) return;
    // Поворот на большом круге тоже наклоняет и сдвигает карту: это вычитается, чтобы поза точно совпала с позой стопки.
    const rad = (q.a * Math.PI) / 180, C = Math.cos(rad), S = Math.sin(rad);
    const px = p.x + p.w / 2 - MID, py = 0.3 * z0.h + p.y - ARC_R;
    const ex = z0.x + z0.w / 2 - MID - (px * C - py * S), ey = 0.3 * z0.h + z0.y - ARC_R - (px * S + py * C);
    const box = { width: `${z0.w}px`, height: `${z0.h}px`, marginLeft: `${(p.w - z0.w) / 2}px`, marginTop: `${p.h - z0.h}px`, rotate: `${z0.r - p.r - q.a}deg`, translate: `${ex * C + ey * S}px ${ey * C - ex * S}px` };
    const own = { width: `${p.w}px`, height: `${p.h}px`, marginLeft: '0px', marginTop: '0px', rotate: '0deg', translate: '0px 0px' };
    run.current.push(card.animate(back ? [own, box] : [box, own], timing));
    const art = p.sm && !z0.sm ? card.querySelector('.ax-art > *') : null;
    if (art) run.current.push(art.animate(back ? [{ scale: 1 }, { scale: 1.2 }] : [{ scale: 1.2 }, { scale: 1 }], timing));
  };

  useLayoutEffect(() => {
    const q = first.current;
    if (q && !isReducedMotion()) play(q, [{ transform: place(q.a, q.y), opacity: q.o ?? 1 }, ...(q.early ? [{ opacity: 1, offset: 0.4 }] : []), { transform: place(0), opacity: 1 }], false);
    const all = run;
    return () => all.current.forEach(a => a.cancel());
    // Приход играется один раз, когда карта появилась.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leaving = !!leave;
  useLayoutEffect(() => {
    if (!leave) return;
    const el = ref.current!, now = getComputedStyle(el), m = new DOMMatrix(now.transform), a = (Math.atan2(m.b, m.a) * 180) / Math.PI;
    if (isReducedMotion() || Math.abs(a) > 24) {
      run.current.forEach(x => x.cancel());
      el.style.opacity = '0';
      return;
    }
    const end = { transform: place(leave.a, leave.y), opacity: leave.o ?? 1 };
    play(leave, [{ transform: place(a), opacity: Number(now.opacity) }, ...(leave.late ? [{ ...end, opacity: 1, offset: 0.92 }] : []), end], true);
    // Уход играется один раз.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  return <div ref={ref} className="ax-arc" style={{ zIndex: layerOf(i, on), transformOrigin: `${MID}px ${bottom + ARC_R}px` }}>{children}</div>;
}
