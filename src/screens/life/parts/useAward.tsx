// Начисление после решения: запись уже в журнале, и значки изменений летят от неё к показателям по дуге, по одному.
// Показатель меняется, когда значок долетел; остальные на это время приглушены. Значения показателей уже посчитало
// ядро — здесь только порядок показа: недолетевшее изменение (held) вычитается из видимого числа. Часы стоят, пока
// начисление не закрыто (adapter.dismissLastChoice).
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useAdapter } from '../../../adapters/useGame';
import type { Snapshot } from '../../../adapters/gameAdapter';
import type { StatKey } from '../../../ui/components';
import { LifeIcon, STAT_ICON_NAME } from '../../../ui/lifeIcons';
import { signed } from './StatChips';

type PerStat<T> = Partial<Record<StatKey, T>>;
/** Долетевшее изменение: id — номер прилёта. */
export type Landed = { id: number; d: number };
export type AwardView = { held: PerStat<number>; landed: PerStat<Landed>; hot: PerStat<boolean>; flying: boolean };
type Point = { x: number; y: number };
export type Flight = { id: number; k: StatKey; d: number; from: Point; to: Point };

/** Экран жизни вернулся на место и запись раскрылась (Journal.shiftIn), полёт, промежуток между значками, показатель меняется чуть раньше конца полёта. */
const RETURN_MS = 1000, FLY_MS = 820, GAP_MS = 260, LAND_EARLY_MS = 90, REST_MS = 450;
/** Сколько ещё видны прилетевшие изменения. */
const KEEP_MS = 1300;
const SIZE = 28;
const NONE: AwardView = { held: {}, landed: {}, hot: {}, flying: false };

const changes = (c: NonNullable<Snapshot['lastChoice']>) => c.entries.flatMap(e => e.fx.filter(f => f.d !== 0));

/**
 * box — корень вкладки, откуда считаются координаты; fromCard — постоянный номер первой новой записи журнала;
 * stats — показатели из снимка (уже после выбора).
 * Возвращает вид показателей и значки в полёте.
 */
export function useAward(lastChoice: Snapshot['lastChoice'], box: RefObject<HTMLElement | null>, fromCard: number, stats: Record<StatKey, number> | null, reduced: boolean): { view: AwardView | null; flights: Flight[] } {
  const adapter = useAdapter();
  const [st, setSt] = useState<{ choice: Snapshot['lastChoice']; view: AwardView }>({ choice: null, view: NONE });
  const [flights, setFlights] = useState<Flight[]>([]);
  const seq = useRef(0);
  const first = useRef(fromCard);
  first.current = fromCard;

  // Показатели до выбора: последние, что были на экране без начисления.
  const before = useRef(stats);
  const held = useRef<PerStat<number>>({});
  useEffect(() => { if (!lastChoice) before.current = stats; }, [stats, lastChoice]);

  let view = st.view;
  if (lastChoice && lastChoice !== st.choice) {
    // В том же кадре, что и сам выбор: показатели ещё старые.
    held.current = {};
    for (const f of changes(lastChoice)) held.current[f.k] = stats && before.current ? stats[f.k] - before.current[f.k] : 0;
    view = { ...NONE, held: held.current };
    setSt({ choice: lastChoice, view });
  }

  useEffect(() => {
    if (!lastChoice) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, f: () => void) => { timers.push(setTimeout(f, ms)); };
    const patch = (f: (v: AwardView) => AwardView) => setSt(s => ({ ...s, view: f(s.view) }));
    const list = changes(lastChoice);
    const land = (i: number) => {
      const { k, d } = list[i]!, id = ++seq.current;
      // Последнее изменение показателя приводит его к настоящему значению (ядро могло упереться в 0 или 100).
      const more = list.slice(i + 1).some(f => f.k === k);
      patch(v => ({ ...v, held: { ...v.held, [k]: more ? (v.held[k] ?? 0) - d : 0 }, landed: { ...v.landed, [k]: { id, d } } }));
    };
    patch(() => ({ ...NONE, held: held.current }));
    const start = reduced ? 0 : RETURN_MS;
    const gap = reduced ? 0 : GAP_MS, fly = reduced ? 0 : FLY_MS;
    if (list.length && !reduced) at(start, () => patch(v => ({ ...v, flying: true })));
    list.forEach(({ k, d }, i) => {
      const t0 = start + i * gap;
      if (!reduced) {
        at(t0, () => {
          const path = pathOf(box.current, k, list.slice(0, i).filter(f => f.k === k).length, first.current);
          if (!path) return;
          const id = ++seq.current;
          setFlights(f => [...f, { id, k, d, ...path }]);
          at(FLY_MS + 60, () => setFlights(f => f.filter(x => x.id !== id)));
          patch(v => ({ ...v, hot: { ...v.hot, [k]: true } }));
        });
      }
      at(t0 + Math.max(0, fly - LAND_EARLY_MS), () => land(i));
    });
    const end = start + (list.length ? (list.length - 1) * gap + fly + (reduced ? 0 : REST_MS) : 0);
    at(end, () => { patch(v => ({ ...v, flying: false, hot: {} })); adapter.dismissLastChoice(); });
    return () => {
      timers.forEach(clearTimeout);
      setFlights([]);
      patch(v => ({ ...v, held: {}, hot: {}, flying: false }));
    };
  }, [adapter, lastChoice, reduced, box]);

  // Прилетевшие значения и подписи под показателями гаснут сами.
  const shown = !lastChoice && Object.keys(view.landed).length > 0;
  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setSt(s => ({ ...s, view: NONE })), KEEP_MS);
    return () => clearTimeout(id);
  }, [shown]);

  return { view: view === NONE ? null : view, flights };
}

/** Путь от значка в новой карточке журнала (n-го с этим показателем) до показателя, в координатах box. */
function pathOf(box: HTMLElement | null, k: StatKey, n: number, first: number): { from: Point; to: Point } | null {
  const target = box?.querySelector<HTMLElement>(`[data-stat="${k}"]`);
  if (!box || !target) return null;
  const R = box.getBoundingClientRect(), z = R.width / box.offsetWidth || 1;
  const mid = (r: DOMRect): Point => ({ x: (r.left + r.width / 2 - R.left) / z, y: (r.top + r.height / 2 - R.top) / z });
  const cards = [...box.querySelectorAll<HTMLElement>('.lc__card')].filter(c => Number(c.dataset.k) >= first);
  const chip = cards.flatMap(c => [...c.querySelectorAll<HTMLElement>(`[data-fx="${k}"]`)])[n];
  const list = box.querySelector('.lb__box')?.getBoundingClientRect();
  if (!list) return null;
  // Значка не видно (длинная запись ушла под край) — летит от верха журнала.
  const c = chip?.getBoundingClientRect();
  const from = c && c.top < list.bottom && c.bottom > list.top ? c : new DOMRect(list.left, list.top, list.width, 60);
  if (c && from === c) chip!.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-in-out' });
  return { from: mid(from), to: mid(target.getBoundingClientRect()) };
}

/** Дуга Безье с равными шагами по длине: скорость на ней задаёт только кривая анимации. */
function arc(a: Point, b: Point, width: number): Keyframe[] {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bend = Math.min(130, len * 0.36);
  const c = { x: Math.max(SIZE, Math.min(width - SIZE, (a.x + b.x) / 2 - (dy / len) * bend)), y: (a.y + b.y) / 2 + (dx / len) * bend };
  const points: (Point & { l: number })[] = [];
  let l = 0;
  for (let i = 0; i <= 36; i++) {
    const s = i / 36, u = 1 - s;
    const p = { x: u * u * a.x + 2 * u * s * c.x + s * s * b.x, y: u * u * a.y + 2 * u * s * c.y + s * s * b.y };
    const q = points[i - 1];
    if (q) l += Math.hypot(p.x - q.x, p.y - q.y);
    points.push({ ...p, l });
  }
  return points.map(p => {
    const o = l ? p.l / l : 1;
    const size = 1 + Math.sin(Math.PI * Math.min(1, o * 1.15)) * 0.45 - o * 0.12;
    return { offset: o, transform: `translate(${p.x - SIZE / 2}px, ${p.y - SIZE / 2}px) scale(${size})` };
  });
}

/** Значок в полёте: разгоняется и тормозит; рядом число изменения. */
export function Flyer({ f }: { f: Flight }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const width = (el.offsetParent as HTMLElement | null)?.offsetWidth ?? 393;
    const runs = [
      el.animate(arc(f.from, f.to, width), { duration: FLY_MS, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', fill: 'both' }),
      el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.93 }, { opacity: 0 }], { duration: FLY_MS + 60, fill: 'both' }),
    ];
    return () => runs.forEach(r => r.cancel());
  }, [f]);
  return <span ref={ref} className="lt-flyer" aria-hidden="true"><b>{signed(f.d)}</b><LifeIcon name={STAT_ICON_NAME[f.k]} size={SIZE} /></span>;
}
