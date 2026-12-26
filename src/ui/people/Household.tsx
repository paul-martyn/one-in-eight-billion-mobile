// Люди дома во весь рост (сцена вкладки «Жизнь»), из генератора Peepulation. В сцене есть глубина
// (просьба 15 ноября 2026): кто ближе — крупнее, стоит ниже и перекрывает тех, кто позади; кто дальше — мельче
// и стоит чуть выше. Семья стоит клином (17 ноября 2026): игрок всегда по центру кадра и впереди; за ним второй
// план — братья и сёстры (и все, кто не родители), слева и справа в порядке списка (первая половина слева, вторая
// справа; если справа места меньше — больше слева); родители — на дальнем плане, по краям: за крайними братьями и
// сёстрами, один слева, другой справа.
// Ближние перекрывают дальних. Если родителей дома нет или нет никого, кроме родителей, планов два, как раньше.
// Люди живые (дыхание, моргание — LivePerson; в сокращённом режиме игры — нет). Если людей много, ряды встают
// теснее, а потом уменьшается весь кадр. Семья появляется вся сразу, когда готовы снимки всех; дальше перемены идут по
// шагам (useFamily): умер — тихо растаял, уехал — облачко, повзрослел — волна, появился — прыжок. fallback (инициал игрока) — если игрока нет в данных или детали генератора не загрузились.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PersonLook } from '../../adapters/vm/appearance';
import { useReducedMotion } from '../motionPrefs';
import { BODY_BOX, bodyOf, peepBand } from '../peeps/peeps';
import type { PeepBand } from '../../vendor/peepulation/peepulation.js';
import { useFrame } from '../frame/Frame';
import { bakeBody, keyOf } from '../peeps/bake';
import { LivePerson, bodyRes } from './LivePerson';
import { uniqueKeys } from './familyChange';
import { cloudDelay, hopDelay, playAged, playCloud, playFade, playHop, playSlide, playWave } from './familyMoves';
import { useFamily } from './useFamily';
import { usePeepsStatus } from './PersonArt';

/** far — дальний план (родители). */
export type HouseholdMemberView = { key: string; look: PersonLook | null; me: boolean; far?: boolean };

/** Наибольший масштаб переднего плана (игрок): px макета на единицу генератора. */
const FRONT_K = 0.64;
/** Второй план относительно переднего: мельче на 12%. */
const BACK = 0.88;
/** Земля второго плана выше на столько единиц переднего плана (около 10 px). */
const RAISE = 16;
/** Дальний план (родители) относительно второго: ещё мельче на 10% и стоит выше ещё на 12 единиц (около 7 px). */
const FAR = 0.9;
const RAISE_FAR = 12;
/** Планы позади игрока: масштаб относительно переднего, подъём земли (единицы переднего плана), порядок перекрытия. */
const LAYERS = [
  { s: BACK, lift: RAISE, z: 20 },
  { s: BACK * FAR, lift: RAISE + RAISE_FAR, z: 10 },
] as const;
/** Какая доля ширины головы соседа прячется за головой игрока. */
const PEEK = 0.3;
/** Головы соседей в заднем ряду заходят друг на друга на столько единиц (их масштаба); теснее всего — MAX. */
const HEAD_OVERLAP = 10;
const HEAD_OVERLAP_MAX = 30;
/** На экране решений герой из сцены вырастает примерно во столько раз: его снимок делается сразу крупным. */
const HERO_ZOOM = 3;
/** Дольше этого семья не ждёт отстающих: показываются те, кто готов. */
const WAIT_ALL_MS = 4000;
/** Разрешение снимка для запаса (warm.ts): не мельче, чем понадобится сцене, — кадр без семьи самый крупный. */
export const householdRes = (me: boolean, k: number) => bodyRes(BODY_BOX.h * FRONT_K * (me ? 1 : BACK), k, me ? HERO_ZOOM : 1);
/** Масштаб, от которого считаются тени (на нём их ширина подобрана в макете). */
const SHADOW_K = 0.5;
/** Над головой игрока — значок: его высота с зазором, px макета. */
const BADGE_ROOM = 22;
/**
 * Где низ значка относительно верха холста головы (14 + 164 · (1 − масштаб) от верха рамки), в единицах генератора:
 * 17.11 — ниже, ближе к голове (было −4). BADGE_BAND — поправка возраста в единицах холста головы (× масштаб): у
 * младенца голова в холсте ниже, без поправки значок висел над ним высоко.
 */
const BADGE_DROP = 1;
const BADGE_BAND: Partial<Record<PeepBand, number>> = { baby: 24 };
/** Высота от низа рамки до верха головы, единиц генератора (верх головы — 14 + 164 · (1 − масштаб) от верха рамки). */
const tallOf = (scale: number) => BODY_BOX.h - 14 - 164 * (1 - scale);

type Body = ReturnType<typeof bodyOf>;
type Person = { m: HouseholdMemberView; b: Body };
type Placed = Person & { x: number; s: number; lift: number; z: number };
/** Человек на стороне клина: половина ширины головы (единицы генератора), план (0 — второй, 1 — дальний) и его масштаб. */
type Slot = Person & { h: number; layer: 0 | 1; s: number };

/**
 * Одна сторона клина, от ближнего к игроку к дальнему: расстояния от центра кадра до центров голов (в единицах
 * переднего плана) и ширина стороны. Первый выглядывает из-за головы игрока (PEEK), соседи на одном плане заходят
 * друг на друга на o (в единицах своего плана), а кто на плане дальше — выглядывает из-за крайнего ближнего (PEEK).
 */
function side(slots: Slot[], meHalf: number, o: number) {
  const d: number[] = [];
  slots.forEach((p, j) => {
    const q = slots[j - 1];
    d.push(!q ? meHalf + p.h * p.s * (1 - 2 * PEEK)
      : q.layer === p.layer ? d[j - 1]! + (q.h + p.h - o) * p.s
      : d[j - 1]! + q.h * q.s + p.h * p.s * (1 - 2 * PEEK));
  });
  const n = slots.length;
  return { d, extent: n ? d[n - 1]! + slots[n - 1]!.h * slots[n - 1]!.s : meHalf };
}

/** Нахлёст для стороны: наименьший, при котором сторона влезает в room при FRONT_K (не больше MAX). */
function overlapFor(slots: Slot[], meHalf: number, room: number) {
  // На сколько единиц переднего плана сдвигается сторона, если нахлёст соседей на одном плане растёт на 1.
  let per = 0;
  for (let j = 1; j < slots.length; j++) if (slots[j]!.layer === slots[j - 1]!.layer) per += slots[j]!.s;
  if (!per || room <= 0) return HEAD_OVERLAP;
  const extra = side(slots, meHalf, HEAD_OVERLAP).extent - room / FRONT_K;
  return Math.min(HEAD_OVERLAP_MAX, Math.max(HEAD_OVERLAP, HEAD_OVERLAP + extra / per));
}

/**
 * Раскладка: x — от центра кадра (единицы переднего плана), s — масштаб относительно переднего плана, lift —
 * подъём земли (единицы переднего плана), z — порядок перекрытия. k — px на единицу переднего плана.
 */
export function householdLayout(bodies: Person[], room: { left: number; right: number; h: number }) {
  const me = bodies.find(p => p.m.me)!;
  const others = bodies.filter(p => p !== me);
  // Второй план — все, кроме родителей; если, кроме родителей, никого нет — родители встают вторым планом.
  const near = others.filter(p => !p.m.far), parents = others.filter(p => p.m.far);
  const layer = near.length ? 1 : 0;
  const slot = (p: Person, layer: 0 | 1): Slot => ({ ...p, h: p.b.headHalf, layer, s: LAYERS[layer].s });
  // Второй план делится по месту сторон: при равном месте — пополам (лишний слева), а когда справа места меньше (там
  // кнопки времени, 17.11) — больше людей встаёт слева, чтобы кадр не мельчал из-за одной стороны.
  const wL = room.left > 0 && room.right > 0 ? room.left / (room.left + room.right) : 0.5;
  const nL = Math.min(near.length, Math.round(near.length * wL));
  const left = near.slice(0, nL).reverse().map(p => slot(p, 0)); // от ближнего к игроку
  const right = near.slice(nL).map(p => slot(p, 0));
  // Родители — по краям, у каждого своя сторона: мама справа, остальные слева. Когда один из них уходит или умирает,
  // второй остаётся на месте, а не перебегает через кадр. Двое на одну сторону не встают.
  const isMom = (p: Person) => p.m.key.startsWith('mom|');
  const sameSide = parents.length > 1 && parents.every(p => isMom(p) === isMom(parents[0]!));
  parents.forEach((p, i) => ((sameSide ? i % 2 : isMom(p)) ? right : left).push(slot(p, layer)));
  const meHalf = me.b.headHalf;
  const L = side(left, meHalf, overlapFor(left, meHalf, room.left));
  const R = side(right, meHalf, overlapFor(right, meHalf, room.right));

  let k = FRONT_K;
  if (room.left > 0) k = Math.min(k, room.left / L.extent);
  if (room.right > 0) k = Math.min(k, room.right / R.extent);
  if (room.h > 0) {
    k = Math.min(k, (room.h - BADGE_ROOM) / tallOf(me.b.scale));
    for (const p of [...left, ...right]) k = Math.min(k, room.h / (tallOf(p.b.scale) * p.s + LAYERS[p.layer].lift));
  }
  k = Math.max(0.2, k);

  const placed: Placed[] = [{ ...me, x: 0, s: 1, lift: 0, z: 30 }];
  const put = (list: Slot[], d: number[], sign: 1 | -1) => list.forEach(({ m, b, layer, s }, j) => {
    placed.push({ m, b, x: sign * d[j]!, s, lift: LAYERS[layer].lift, z: LAYERS[layer].z - j });
  });
  put(left, L.d, -1);
  put(right, R.d, 1);
  return { k, placed };
}

type Room = { c: number; left: number; right: number; h: number; /** Сцена вокруг области людей: её левый край, ширина и поля сверху и снизу. */ x: number; w: number; top: number; low: number };

export function Household({ members, lost, badge, label, fallback, instant = false, delay = 0, onBusy }: {
  members: HouseholdMemberView[]; badge: ReactNode; label: string; fallback: ReactNode;
  /** Кого больше нет в живых (look.id): они исчезают спокойно, без облачка. */
  lost?: string[] | undefined;
  /** Перемены без движения (пропуск, конец жизни). */
  instant?: boolean;
  /** Пауза перед движением, мс: экран решения ещё растворяется. */
  delay?: number;
  /** Идёт показ перемен; следующий вопрос ждёт его конца. */
  onBusy?: (busy: boolean) => void;
}) {
  const status = usePeepsStatus();
  const ready = status === 'ready';
  const reduced = useReducedMotion();
  const frame = useFrame();
  const ref = useRef<HTMLDivElement | null>(null);
  const fx = useRef<HTMLSpanElement | null>(null);
  // Место под людей: от центра кадра (середина сцены) до краёв области .pa-home и её высота.
  const [room, setRoom] = useState<Room>({ c: 0, left: 0, right: 0, h: 0, x: 0, w: 0, top: 0, low: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const box = el.offsetParent as HTMLElement | null;
      const w = box?.clientWidth ?? el.clientWidth, c = w / 2 - el.offsetLeft, h = el.clientHeight;
      const next: Room = { c, left: c, right: el.clientWidth - c, h, x: -el.offsetLeft, w, top: el.offsetTop, low: (box?.clientHeight ?? h) - el.offsetTop - h };
      setRoom(r => ((Object.keys(next) as (keyof Room)[]).every(q => r[q] === next[q]) ? r : next));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready]);

  const known = useMemo(() => uniqueKeys(members.filter(m => m.look)), [members]);
  const [up, setUp] = useState(false);
  const { layers, step } = useFamily(known, {
    drawing: look => keyOf(bodyOf(look).svg),
    prepare: list => Promise.all(list.map(m => bakeBody(bodyOf(m.look!).svg, householdRes(m.me, frame.k)))),
    instant: instant || reduced || !up,
    delay, onBusy, lost,
  });

  const shown = layers[layers.length - 1]!.members;
  const drawn = useRef(new Set<string>());
  const count = ready ? shown.length : 0;
  const onShown = (key: string) => {
    drawn.current.add(key);
    if (shown.every(m => drawn.current.has(m.key))) setUp(true);
  };
  useEffect(() => {
    if (!count) return;
    const id = setTimeout(() => setUp(true), WAIT_ALL_MS);
    return () => clearTimeout(id);
  }, [count]);

  // Движение начинается в том же кадре, в котором React поставил людей на места шага.
  useLayoutEffect(() => {
    const el = ref.current, air = fx.current;
    if (!el || !air || step.kind === 'still') return;
    const boxes = [...el.querySelectorAll<HTMLElement>('.pa-home__layer')], top = boxes[boxes.length - 1]!;
    const people = [...top.querySelectorAll<HTMLElement>('.pa-home__p')].filter(p => step.who.includes(p.dataset.key!));
    const { placed, k } = householdLayout(shown.map(m => ({ m, b: bodyOf(m.look!) })), room);
    const spots = new Map(placed.map(p => [p.m.key, { x: room.c + p.x * k, y: p.lift * k, tall: tallOf(p.b.scale) * k * p.s, baby: peepBand(p.m.look!.years) === 'baby' }]));
    if (step.kind === 'wave' && boxes.length > 1) playWave(air, boxes[0]!, top, { left: room.x, width: room.w, bottom: -room.low, height: room.top + room.h + room.low });
    people.forEach((p, i) => {
      const at = spots.get(p.dataset.key!);
      if (!at) return;
      if (step.kind === 'cloud') playCloud(air, at, cloudDelay(i, people.length));
      const whole = p.querySelector<HTMLElement>('.pa-home__move')!, figure = p.querySelector<HTMLElement>('.pa-home__body')!;
      if (step.kind === 'fade') playFade(air, whole, figure, at);
      if (step.kind === 'hop') playHop(air, whole, figure, at, at.baby, hopDelay(i, people.length));
      if (step.kind === 'wave') playAged(air, figure, at, (at.x - room.x) / (room.w || 1));
    });
    // Шаг — новый объект на каждую перемену; остальное к этому кадру уже его.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (status === 'error' || !shown.some(m => m.me)) return <>{fallback}</>;
  if (!ready) return null;
  return (
    <div ref={ref} className={`pa-home ${reduced ? '' : 'is-alive'} ${up ? '' : 'is-waiting'}`}>
      {label ? <p className="sr-only">{label}</p> : null}
      {layers.map(layer => {
        const { k, placed } = householdLayout(layer.members.map(m => ({ m, b: bodyOf(m.look!) })), room);
        return (
          // Окно во всю сцену: во время волны оно обрезает свою семью (is-cut), в остальное время ни на что не влияет.
          <div key={layer.id} className={`pa-home__layer${layers.length > 1 ? ' is-cut' : ''}`} style={{ left: room.x, width: room.w, top: -room.top, bottom: -room.low }}>
            <div className="pa-home__in" style={{ left: -room.x, right: 0, top: room.top, bottom: room.low }}>
              {placed.map(p => (
                <Member key={p.m.key} p={p} k={k} room={room} badge={badge} onShown={up ? undefined : () => onShown(p.m.key)} />
              ))}
            </div>
          </div>
        );
      })}
      <span ref={fx} className="pa-home__fx" style={{ zIndex: 40 }} aria-hidden="true" />
    </div>
  );
}

/** Человек на своём месте. Когда место меняется, он переходит на него, а не перескакивает. */
function Member({ p: { m, b, x, s, lift, z }, k, room, badge, onShown }: { p: Placed; k: number; room: Room; badge: ReactNode; onShown: (() => void) | undefined }) {
  const kp = k * s, cx = room.c + x * k, bottom = lift * k;
  const move = useRef<HTMLSpanElement | null>(null);
  const was = useRef({ room, cx, bottom, kp });
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const a = was.current;
    was.current = { room, cx, bottom, kp };
    // Изменился сам экран — люди сразу на местах.
    if (a.room !== room || reduced || !move.current) return;
    if (Math.abs(a.cx - cx) + Math.abs(a.bottom - bottom) + Math.abs(a.kp / kp - 1) > 0.01) playSlide(move.current, a.cx - cx, bottom - a.bottom, a.kp / kp);
  }, [room, cx, bottom, kp, reduced]);
  return (
    <span
      data-key={m.key}
      className={`pa-home__p ${m.me ? 'pa-home__p--me' : ''}`}
      style={{ left: cx - BODY_BOX.cx * kp, bottom, width: BODY_BOX.w * kp, height: BODY_BOX.h * kp, zIndex: z }}
      aria-hidden="true"
    >
      <span ref={move} className="pa-home__move">
        <span className="pa-home__shadow" style={{ width: Math.max(18, 40 * b.scale) * (kp / SHADOW_K) }} />
        <span className="pa-home__body">
          <LivePerson svg={b.svg} scale={b.scale} height={BODY_BOX.h * kp} zoom={m.me ? HERO_ZOOM : 1} keepSvg={m.me} onShown={onShown} />
          {m.me ? <span className="pa-home__badge" style={{ top: (14 + 164 * (1 - b.scale) + BADGE_DROP + (BADGE_BAND[peepBand(m.look!.years)] ?? 0) * b.scale) * kp }}>{badge}</span> : null}
        </span>
      </span>
    </span>
  );
}
