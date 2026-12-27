// Награда за пойманное на планете лицо летит к своему счётчику: поверх панели, по дуге, и по дороге
// вырастает до размера значка в счётчике. Когда долетела, планета сообщает «catch» и пружинит сам значок.
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { GameIcon } from '../../ui/gameIcons';
import { usePlanetEvents } from '../../ui/planet/bus';
import type { CatchFlight } from '../../ui/planet/planetCore.js';

type Flight = CatchFlight & { id: number };
/** Размер значка валюты в счётчике (BanknotesBig, GemBig) и доля его в начале полёта. */
const SIZE = 32, START = 0.5;
/** Дуга: насколько середина пути левее и выше прямой. */
const BEND = { x: 30, y: 50 };
const STEPS = 16;

function Flyer({ f, root, onEnd }: { f: Flight; root: HTMLElement; onEnd: (id: number) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current, icon = root.querySelector(`[data-meta-slot="${f.reward === 'gem' ? 'gems' : 'dollars'}"] .meta-pill__icon`);
    if (!el || !icon) { onEnd(f.id); return; }
    const r = root.getBoundingClientRect(), k = r.width / root.offsetWidth || 1, a = icon.getBoundingClientRect();
    const from = { x: f.x * root.offsetWidth, y: f.y * root.offsetHeight };
    const to = { x: (a.left + a.width / 2 - r.left) / k, y: (a.top + a.height / 2 - r.top) / k };
    const mid = { x: (from.x + to.x) / 2 - BEND.x, y: Math.min(from.y, to.y) - BEND.y };
    const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
      // Разгон по дуге; рост ровный, чтобы значок не вырастал рывком в самом конце.
      const u = i / STEPS, e = u ** 1.6, q = 1 - e;
      const x = q * q * from.x + 2 * q * e * mid.x + e * e * to.x, y = q * q * from.y + 2 * q * e * mid.y + e * e * to.y;
      return { transform: `translate(${(x - SIZE / 2).toFixed(1)}px, ${(y - SIZE / 2).toFixed(1)}px) scale(${(START + (1 - START) * u).toFixed(3)})` };
    });
    const run = el.animate(frames, { duration: f.ms, fill: 'both' });
    run.onfinish = () => onEnd(f.id);
    return () => run.cancel();
  }, [f, root, onEnd]);
  return <span ref={ref} className="hub-fly__item hub-fly__catch"><GameIcon name={f.reward === 'gem' ? 'gems' : 'dollars'} size={SIZE} /></span>;
}

export function CatchFlights({ rootRef, active }: { rootRef: RefObject<HTMLDivElement | null>; active: boolean }) {
  const [list, setList] = useState<Flight[]>([]);
  const next = useRef(0);
  usePlanetEvents((type, payload) => {
    if (type === 'fly') setList(l => [...l, { ...(payload as CatchFlight), id: ++next.current }]);
  }, active);
  const end = useCallback((id: number) => setList(l => l.filter(f => f.id !== id)), []);
  if (!list.length || !rootRef.current) return null;
  return <div className="hub-fly" aria-hidden="true">{list.map(f => <Flyer key={f.id} f={f} root={rootRef.current!} onEnd={end} />)}</div>;
}
