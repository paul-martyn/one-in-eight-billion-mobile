// Изменения показателей — одна логика для записей журнала и для решений. Прибавка летит из своей записи поштучно: «+5» —
// пять значков, каждый прыгает по-своему; долетел значок — число выросло на единицу, и от него вверх уходит «+1». Потеря никуда
// не летит: «−4» со значком поднимается от числа, а само число плавно убывает. Значения уже посчитало ядро, здесь только
// порядок показа: то, что ещё не показано (held), вычитается из видимого числа. После решения часы стоят, пока показ не
// закончен (adapter.dismissLastChoice).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useAdapter } from '../../../adapters/useGame';
import type { Snapshot } from '../../../adapters/gameAdapter';
import type { JournalEntryVM } from '../../../adapters/viewModels';
import type { StatKey } from '../../../ui/components';
import { MINI_STAT } from '../../../ui/miniIcons';
import { signed } from './StatChips';

type PerStat<T> = Partial<Record<StatKey, T>>;
type Point = { x: number; y: number };
/** Изменение одного показателя в записи abs; share — сколько из него ядро учло (у краёв шкалы меньше, чем в записи). */
type Job = { abs: number; k: StatKey; d: number; share: number };
type Batch = { id: number; jobs: Job[] };

/** Запись встала на место (Journal.shiftIn); после решения — ещё и вернулся экран жизни, а запись раскрылась. */
const ENTRY_MS = 380, CHOICE_MS = 1000;
/** Полёт, промежуток между значками одного показателя и весь их вылет, сдвиг между показателями, пауза в конце. */
const FLY_MS = 640, GAP_MS = 150, SPREAD_MS = 1200, NEXT_MS = 200, REST_MS = 450;
/** На перемотке записи идут чаще: значков столько же, но вылетают они кучнее. */
const FAST_SPREAD_MS = 260, FAST_FLY_MS = 480;
/** Больше значков не различить: дальше один значок несёт несколько единиц. */
const MAX_PIECES = 20;
/** Подпись у показателя: прибавка и потеря; без движения подпись просто стоит. */
const GAIN_MS = 620, LOSS_MS = 1300, STILL_MS = 1200, PUNCH_MS = 380;
const SIZE = 22;
const STATS: readonly StatKey[] = ['hl', 'h', 'sm', 'so'];
const clamp = (v: number) => Math.max(0, Math.min(100, v));

/**
 * target — показатели, какими они должны стать вместе с последней записью. Возвращает то, что видно сейчас, и flying:
 * есть ли ещё непоказанное.
 */
export function useStatFlights({ batch, fresh, freshFrom, resets, target, lastChoice, box, reduced, fast, instant }: {
  batch: number; fresh: JournalEntryVM[]; freshFrom: number; resets: number; target: Record<StatKey, number> | null;
  lastChoice: Snapshot['lastChoice']; box: RefObject<HTMLElement | null>; reduced: boolean; fast: boolean; instant: boolean;
}): { shown: Record<StatKey, number> | null; flying: boolean } {
  const adapter = useAdapter();
  const [st, setSt] = useState<{ resets: number; batch: Batch; held: PerStat<number>; left: number }>({ resets, batch: { id: batch, jobs: [] }, held: {}, left: 0 });
  const seen = useRef(target);
  let now = st;
  if (st.resets !== resets) now = { resets, batch: { id: batch, jobs: [] }, held: {}, left: 0 };
  else if (st.batch.id !== batch) {
    // В том же кадре, что и сама запись: число ещё прежнее.
    const held = { ...st.held }, value = { ...seen.current };
    const jobs = instant || !target ? [] : fresh.flatMap((e, i) => e.fx.filter(f => f.d !== 0).map((f): Job => {
      const from = value[f.k] ?? target[f.k], to = clamp(from + f.d);
      value[f.k] = to;
      held[f.k] = (held[f.k] ?? 0) + to - from;
      return { abs: freshFrom + i, k: f.k, d: f.d, share: to - from };
    }));
    now = { resets, batch: { id: batch, jobs }, held, left: st.left + jobs.length };
  }
  if (now !== st) setSt(now);
  // seen — настоящие значения, к которым показ придёт: от них считается следующая запись.
  useLayoutEffect(() => { seen.current = target; }, [target]);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const nodes = useRef(new Set<HTMLElement>());
  const at = useCallback((ms: number, f: () => void) => {
    const id = setTimeout(() => { timers.current.delete(id); f(); }, ms);
    timers.current.add(id);
  }, []);
  useEffect(() => {
    const all = timers.current, drawn = nodes.current;
    return () => { all.forEach(clearTimeout); all.clear(); drawn.forEach(n => n.remove()); drawn.clear(); };
  }, [resets]);

  const mode = useRef({ choice: false, fast });
  mode.current = { choice: !!lastChoice, fast };
  const jobs = now.batch.jobs;
  useEffect(() => {
    if (!jobs.length) return;
    const root = () => box.current;
    const release = (k: StatKey, share: number, last: boolean) =>
      setSt(s => ({ ...s, held: { ...s.held, [k]: (s.held[k] ?? 0) - share }, left: s.left - (last ? 1 : 0) }));
    for (const { job, t0, pieces, gap, fly } of plan(jobs, mode.current.choice, mode.current.fast, reduced)) {
      if (job.d < 0 || reduced) {
        at(t0, () => { release(job.k, job.share, true); note(nodes.current, root(), job.k, job.d, reduced, 0); });
        continue;
      }
      let left = job.share;
      for (let i = 0; i < pieces; i++) {
        const units = Math.floor(((i + 1) * job.d) / pieces) - Math.floor((i * job.d) / pieces);
        const last = i === pieces - 1, share = last ? left : Math.min(left, units);
        left -= share;
        at(t0 + i * gap, () => launch(nodes.current, root(), job, i, fly));
        at(t0 + i * gap + fly, () => { release(job.k, share, last); note(nodes.current, root(), job.k, units, false, i); });
      }
    }
  }, [jobs, at, box, reduced]);

  // Часы после решения идут снова, когда всё показано.
  const first = useRef(jobs);
  first.current = jobs;
  useEffect(() => {
    if (!lastChoice) return;
    const end = plan(first.current, true, mode.current.fast, reduced).reduce((n, p) => Math.max(n, p.end + REST_MS), reduced ? 0 : CHOICE_MS);
    const id = setTimeout(() => adapter.dismissLastChoice(), end);
    return () => clearTimeout(id);
  }, [adapter, lastChoice, reduced]);

  if (!target) return { shown: null, flying: false };
  const shown = { ...target };
  for (const k of STATS) shown[k] = clamp(target[k] - (now.held[k] ?? 0));
  return { shown, flying: now.left > 0 };
}

/** Когда и сколько значков вылетает у каждого изменения. */
function plan(jobs: Job[], choice: boolean, fast: boolean, reduced: boolean) {
  const quick = fast && !choice, fly = quick ? FAST_FLY_MS : FLY_MS;
  const start = reduced ? 0 : choice ? CHOICE_MS : quick ? 120 : ENTRY_MS;
  return jobs.map((job, i) => {
    const pieces = Math.min(MAX_PIECES, Math.abs(job.d));
    const gap = Math.min(quick ? 60 : GAP_MS, (quick ? FAST_SPREAD_MS : SPREAD_MS) / pieces);
    const t0 = start + (reduced || quick ? 0 : i * NEXT_MS);
    return { job, pieces, gap, fly, t0, end: reduced ? 0 : t0 + (job.d > 0 ? (pieces - 1) * gap + fly : 400) };
  });
}

function draw(nodes: Set<HTMLElement>, parent: HTMLElement, className: string, k: StatKey, size: number, text: string): HTMLElement {
  const el = document.createElement('span'), img = document.createElement('img');
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  img.src = MINI_STAT[k];
  img.width = img.height = size;
  img.alt = '';
  el.append(text, img);
  parent.append(el);
  nodes.add(el);
  return el;
}
/** Панч: показатель рывком вырастает от попадания и успокаивается. Следующее попадание продолжает с текущего размера. */
function punch(el: Element | null | undefined) {
  el?.animate([
    { transform: getComputedStyle(el).transform }, { transform: 'scale(1.32)', offset: 0.22 }, { transform: 'scale(0.92)', offset: 0.55 },
    { transform: 'scale(1.05)', offset: 0.78 }, { transform: 'none' },
  ], { duration: PUNCH_MS, easing: 'ease-out' });
}
const drop = (nodes: Set<HTMLElement>, el: HTMLElement) => { nodes.delete(el); el.remove(); };

/** Подпись поднимается от числа и гаснет; число подпрыгивает, а от упавшего в него значка показатель получает панч. Соседние «+1» чуть разведены, чтобы не слипались. */
function note(nodes: Set<HTMLElement>, box: HTMLElement | null, k: StatKey, d: number, still: boolean, i: number) {
  const stat = box?.querySelector<HTMLElement>(`[data-stat="${k}"]`);
  if (!stat) return;
  const el = draw(nodes, stat, `lt-stat__d ${d > 0 ? 'is-up' : 'is-down'}`, k, 16, signed(d));
  const x = d > 0 ? [0, 9, -9][i % 3]! : 0;
  const pose = (y: number, size: number, opacity: number, offset: number): Keyframe => ({ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${size})`, opacity, offset });
  const run = still
    ? el.animate([pose(-26, 1, 1, 0), pose(-26, 1, 1, 1)], { duration: STILL_MS, fill: 'both' })
    : el.animate([pose(0, 0.7, 0, 0), pose(-8, 1, 1, 0.18), pose(-28, 1, 1, 0.7), pose(-36, 0.9, 0, 1)], { duration: d > 0 ? GAIN_MS : LOSS_MS, easing: 'ease-out', fill: 'both' });
  run.onfinish = () => drop(nodes, el);
  if (still) return;
  const n = stat.querySelector('.lt-stat__n');
  if (d > 0) { punch(stat.querySelector('.lt-stat__art')); punch(n); }
  else n?.animate([{ transform: 'none' }, { transform: 'scale(1.3)', offset: 0.35 }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
}

/** Значок i вылетает из своей записи к показателю. */
function launch(nodes: Set<HTMLElement>, box: HTMLElement | null, job: Job, i: number, fly: number) {
  const path = box && pathOf(box, job);
  if (!path) return;
  const el = draw(nodes, box, 'lt-flyer', job.k, SIZE, '');
  const run = el.animate(jump(path.from, path.to, box.offsetWidth, i), { duration: fly, fill: 'both' });
  run.onfinish = () => drop(nodes, el);
}

/** Путь от значка в карточке журнала до показателя, в координатах box. */
function pathOf(box: HTMLElement, { abs, k }: Job): { from: Point; to: Point } | null {
  const target = box.querySelector(`[data-stat="${k}"]`), list = box.querySelector('.lb__box')?.getBoundingClientRect();
  const R = box.getBoundingClientRect();
  if (!target || !list || !R.width) return null;
  const z = R.width / box.offsetWidth;
  const mid = (r: DOMRect): Point => ({ x: (r.left + r.width / 2 - R.left) / z, y: (r.top + r.height / 2 - R.top) / z });
  // Последствие решения стоит в карточке самого решения — предыдущей записи.
  const card = box.querySelector(`.lc__card[data-k="${abs}"]`) ?? box.querySelector(`.lc__card[data-k="${abs - 1}"]`);
  const c = card?.querySelector(`[data-fx="${k}"] img`)?.getBoundingClientRect();
  // Значка не видно (длинная запись ушла под край, открыт «Фокус») — летит от верха журнала.
  const from = c && c.top < list.bottom && c.bottom > list.top ? c : new DOMRect(list.left, list.top, list.width, 60);
  return { from: mid(from), to: mid(target.getBoundingClientRect()) };
}

/** Доли прыжка: присел, взлетел выше показателя, упал в него. */
const CROUCH = 0.17, TOP = 0.76, OVER = 30;
/** В какую сторону и насколько уходит каждый следующий значок: прыжки рядом, но не один в один. */
const SIDE = [26, -34, 48, -14, 38, -50, 10];

/**
 * Прыжок в показатель. Скорость задают сами кадры: взлёт резкий и гаснет к верхней точке, падение разгоняется; на
 * старте значок сплющен, во взлёте вытянут.
 */
function jump(a: Point, b: Point, width: number, i: number): Keyframe[] {
  const top = b.y - OVER, side = SIDE[i % SIDE.length]!;
  const at = (o: number): Keyframe => {
    let x = a.x, y = a.y, sx = 1, sy = 1, size = 0.7, turn = 0;
    if (o <= CROUCH) {
      const u = Math.sin((o / CROUCH) * (Math.PI / 2));
      y += 5 * u; sx += 0.3 * u; sy -= 0.32 * u;
    } else {
      const all = (o - CROUCH) / (1 - CROUCH);
      x = Math.max(SIZE, Math.min(width - SIZE, a.x + (b.x - a.x) * all + Math.sin(Math.PI * all ** 0.6) * side));
      if (o <= TOP) {
        const u = (o - CROUCH) / (TOP - CROUCH), left = (1 - u) ** 2.6, start = Math.max(0, 1 - u * 8);
        y = a.y + 5 * start + (top - a.y) * (1 - left);
        sx = 1 - 0.2 * left + 0.5 * start; sy = 1 + 0.3 * left - 0.62 * start;
        size = 0.7 + 0.65 * Math.min(1, u * 1.8);
      } else {
        const u = (o - TOP) / (1 - TOP);
        y = top + OVER * u * u;
        sx = 1 - 0.12 * u; sy = 1 + 0.16 * u;
        size = 1.35 - 0.5 * u * u;
      }
      turn = Math.sin(Math.PI * all) * Math.sign(side) * 22;
    }
    return {
      offset: o, opacity: Math.min(1, o * 14),
      transform: `translate(${x - SIZE / 2}px, ${y - SIZE / 2}px) rotate(${turn}deg) scale(${size * sx}, ${size * sy})`,
    };
  };
  return Array.from({ length: 41 }, (_, n) => at(n / 40));
}
