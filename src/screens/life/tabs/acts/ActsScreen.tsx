// Экран активностей: внизу карты дел в руке, над ними герой думает о фокусе года, вверху показатели и кошелёк.
// Нажать на карту — раскрыть, вести пальцем — листать, смахнуть вверх или нажать кнопку — сделать. Стопка раскрывается
// веером, «Назад» складывает её обратно. Дело выполняет движок сразу, а экран показывает последствия по шагам: карта
// уменьшается с галочкой, уходят деньги, от карты летят показатели, потом появляется запись. Время здесь не идёт.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import type { Top } from '../../../../adapters/commands';
import type { LifeVM, Stats } from '../../../../adapters/viewModels';
import { actEffects, actsView, type ActGroup, type ActsVM, type ActVM, type StatFx } from '../../../../adapters/vm/acts';
import type { PersonLook } from '../../../../adapters/vm/appearance';
import { gestureId, useAdapter } from '../../../../adapters/useGame';
import { useBack } from '../../../../flow/useBack';
import { t } from '../../../../i18n';
import { iconUrl, warmIcons } from '../../../../ui/activityIcons';
import type { StatKey } from '../../../../ui/components';
import { FRAME_W, useFrame } from '../../../../ui/frame/Frame';
import { fitSize, useFontsReady } from '../../../../ui/frame/fit';
import { bakeBody } from '../../../../ui/peeps/bake';
import { bodyOf } from '../../../../ui/peeps/peeps';
import { bodyRes } from '../../../../ui/people/LivePerson';
import { PersonFigure, usePeepsReady } from '../../../../ui/people/PersonArt';
import { MINI_STAT } from '../../../../ui/miniIcons';
import { refuse } from '../../../../ui/refuse';
import { Wallet } from '../../../../ui/Wallet';
import { STAT_LABEL } from '../../parts/lifeHooks';
import { groupName, handOf, iconsOf, opensAt, SUIT_ICON, SUITS, YOUNG_TILL, type Card, type Place, type SuitId } from './actsCards';
import { handBottom, heroOf, LIFT, MID, OPEN_W, openPose, slotsOf, stageOf, statX, type Slots } from './actsLayout';
import { Arc, type Move } from './Arc';
import { FocusThought, FocusTiles, type FocusStep } from './FocusThought';
import { Face, HandCard, Pic, RepeatSwitch } from './HandCard';
import './acts.css';

const STATS: readonly StatKey[] = ['hl', 'h', 'sm', 'so'];
/** Поворот на круге, на котором карты уже за краем экрана; сдвиг между картами при уходе и приходе, мс. */
const AWAY = 36, OUT_STEP = 17, IN_STEP = 22;
/** После «Сделать», мс: когда уходят деньги, когда летят показатели, когда появляется запись, если показатели те же. */
const CASH_AT = 240, FX_AT = 420, NOTE_AT = 800;
const FLY_MS = 950, FLY_STEP = 60, FLY_MAX = 8;
const NOTE_MS = 5200, NOTE_BYE_MS = 380, SURE_MS = 3000;
const SWIPE_UP = -70;

/** top — карта, раскрытая в момент ухода: она уходит поверх своих соседей. */
type Deck = { n: number; cards: Card[]; up: boolean; top: string | null; come: ((c: Card, i: number, m: number) => Move) | null; leave: ((c: Card, i: number, m: number) => Move) | null };
type Fly = { id: string; k: StatKey; x: number; y: number; dx: number; dy: number; delay: number; fall: boolean };
type Note = { n: number; text: string; key: string; card: Pick<Card, 'icon' | 'look'> };
type State = Place & {
  pick: string | null;
  sure: string | null;
  drag: number;
  foc: FocusStep;
  /** Мысль спрятана сразу после дела: до записи. */
  hush: boolean;
  joy: boolean;
  /** Номер руки: у новой руки карты появляются заново. */
  n: number;
  come: Deck['come'];
  outs: Deck[];
  note: Note | null;
  /** Пока последствия не показаны: прежние деньги и сколько показателей ещё в полёте. */
  held: { money: string | null; stats: StatFx };
  spent: { text: string | null; n: number };
  fly: Fly[];
  bump: StatFx;
  /** Дела, которые движок после выполнения больше не предлагает: стоят с галочкой до ухода с экрана. */
  gone: { act: ActVM; at: number }[];
};

/** Что сделали последним у пунктов, где движок не помнит вариант (курсы, поездка на родину): живёт, пока открыта игра. */
const lastDone = new Map<string, { key: string; since: number | null }>();
let counter = 0;

const round = (s: Stats) => Object.fromEntries(STATS.map(k => [k, Math.round(s[k])])) as Record<StatKey, number>;

export function ActsScreen({ view, life, lifeSeq, active }: { view: ActsVM; life: LifeVM; lifeSeq: number; active: boolean }) {
  const adapter = useAdapter();
  const frame = useFrame();
  useFontsReady();
  const stage = stageOf(frame), { H, low } = stage;

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => { const all = timers.current; return () => { all.forEach(clearTimeout); all.clear(); }; }, []);
  const later = (ms: number, run: () => void) => { const id = setTimeout(() => { timers.current.delete(id); run(); }, ms); timers.current.add(id); return id; };

  // «Сейчас» не меняется, пока экран открыт: сделанное остаётся на месте с галочкой.
  const [now] = useState(() => (view.now.length > 1 ? view.now : []));
  const [s, setS] = useState<State>(() => ({
    suit: now.length ? 'now' : view.acts.some(a => a.suit === 'hobby') ? 'hobby' : view.acts[0]?.suit ?? 'hobby',
    sub: null, pick: null, sure: null, drag: 0, foc: false, hush: false, joy: false, n: 0, come: null, outs: [], note: null,
    held: { money: null, stats: {} }, spent: { text: null, n: 0 }, fly: [], bump: {}, gone: [],
  }));
  const patch = (o: Partial<State> | ((q: State) => Partial<State> | null)) => setS(q => { const x = typeof o === 'function' ? o(q) : o; return x ? { ...q, ...x } : q; });

  const acts = useMemo(() => {
    const list = view.acts.map(a => {
      const mine = lastDone.get(`${lifeSeq}:${a.id}`);
      return a.wait !== null && !a.done && mine?.key === a.key && mine.since === a.since ? { ...a, done: true } : a;
    });
    for (const g of s.gone) if (!list.some(a => a.key === g.act.key)) list.splice(Math.min(g.at, list.length), 0, g.act);
    return list;
  }, [view, s.gone, lifeSeq]);
  const handAt = (at: Place) => handOf(view, acts, now, at, s.sure);
  const cards = handAt(s);
  const slots = slotsOf(stage, cards.length);
  const openAt = cards.findIndex(c => c.id === s.pick), picked = openAt < 0 ? null : cards[openAt]!;
  const canAct = active && !life.pending;

  // Что даст дело: движок выполняет его на копии жизни. Для уже сделанного остаётся то, что было показано.
  const seenFx = useRef(new Map<string, StatFx>());
  const pickKey = picked?.act?.avail ? picked.act.key : null;
  const pickFx = useMemo(() => {
    if (!pickKey) return null;
    const fx = adapter.view((T: Top) => actEffects(T, pickKey)) ?? {};
    seenFx.current.set(pickKey, fx);
    return fx;
    // view меняется вместе со снимком жизни.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, pickKey, view]);
  const fxOf = (c: Card) => (c.id === s.pick ? pickFx : null) ?? seenFx.current.get(c.id) ?? {};

  // ---- Картинки и герой ----
  useEffect(() => { warmIcons(iconsOf(view, life.focus.options.map(o => o.k))); }, [view, life.focus.options]);
  const peeps = usePeepsReady();
  const glad = useMemo<PersonLook | null>(() => (view.me ? { ...view.me, state: { h: 95, hl: Math.max(70, view.me.state?.hl ?? 70) } } : null), [view.me]);
  const hero = heroOf(stage, peeps && view.me ? bodyOf(view.me).scale : 1);
  useEffect(() => { if (peeps && glad) void bakeBody(bodyOf(glad).svg, bodyRes(hero.height, frame.k)); }, [peeps, glad, hero.height, frame.k]);

  // ---- Смена карт ----
  const close: Partial<State> = { pick: null, sure: null, drag: 0 };
  const swap = (at: Place, leave: Deck['leave'], come: Deck['come'], ms: number) => {
    const out: Deck = { n: s.n, cards, up: !!s.sub, top: s.pick, come: null, leave };
    patch(q => ({ ...close, ...at, n: q.n + 1, come, outs: [...q.outs, out].slice(-3) }));
    later(ms, () => patch(q => ({ outs: q.outs.filter(o => o !== out) })));
  };
  /** Другой раздел: старые карты улетают по одной, следом прилетают новые. dir 1 — новые приходят справа. */
  const deal = (dir: 1 | -1, suit: SuitId) => {
    const wait = cards.length ? (cards.length - 1) * OUT_STEP + 126 : 0, turn = (i: number, m: number) => (dir > 0 ? i : m - 1 - i);
    swap({ suit, sub: null }, (_c, i, m) => ({ a: -dir * AWAY, d: 210, w: turn(i, m) * OUT_STEP, e: 'cubic-bezier(.45,0,.8,.55)' }),
      (_c, i, m) => ({ a: dir * AWAY, d: 300, w: wait + turn(i, m) * IN_STEP, e: 'cubic-bezier(.25,.72,.35,1.02)' }), wait + 5 * IN_STEP + 340);
  };
  /** Группа: карты раскрываются веером из своей стопки и складываются обратно в неё, остальные уступают место. */
  const fold = (box: ActGroup, open: boolean) => {
    const list = open ? cards : handAt({ suit: s.suit, sub: null }), at = list.findIndex(c => c.box === box);
    const slot = slotsOf(stage, list.length).at(Math.max(0, at)), from = { ...slot, y: slot.y + LIFT };
    const turn = (i: number, m: number) => from.deg - slotsOf(stage, m).at(i).deg;
    if (open) {
      swap({ suit: s.suit, sub: box }, c => (c.box === box ? { a: 0, o: 0, d: 110, w: 0, e: 'ease-out' } : { a: 0, y: 70, o: 0, d: 150, w: 0, e: 'ease-in' }),
        (_c, i, m) => ({ a: turn(i, m), from, d: 340, w: 20 + i * 8, e: 'cubic-bezier(.32,.1,.15,1)' }), 440);
    } else {
      // Стопка сразу поднимается на своё место, карты уходят под неё точно в ту же позу: подмены не видно.
      swap({ suit: s.suit, sub: null }, (_c, i, m) => ({ a: turn(i, m), from, o: 0, late: true, d: 270, w: 0, e: 'cubic-bezier(.4,.05,.2,1)' }),
        c => ({ a: 0, y: c.box === box ? 44 : 70, o: 0, early: true, d: c.box === box ? 230 : 250, w: c.box === box ? 0 : 60, e: 'cubic-bezier(.25,.8,.35,1)' }), 330);
    }
  };
  const openSuit = (suit: SuitId) => {
    if (suit !== s.suit) deal(SUITS.indexOf(suit) > SUITS.indexOf(s.suit) ? 1 : -1, suit);
    else if (s.sub) fold(s.sub, false);
    else if (s.pick) patch(close);
  };

  // ---- Дело ----
  const nope = (c: Card) => {
    patch({ drag: 0 });
    const el = root.current?.querySelector(`.ax-card[data-id="${CSS.escape(c.id)}"][data-i]`), poor = c.st === 'lock' && !!c.act?.poor;
    refuse({ card: el?.querySelector('.ax-card__in'), button: poor ? el?.querySelector('.ax-do') : null, wallet: poor ? root.current?.querySelector('.ax-wallet') : null });
  };
  const sureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showNote = (note: Note) => {
    patch(q => ({ hush: false, note: q.foc ? null : note }));
    later(Math.max(NOTE_MS, 1800 + note.text.length * 55), () => patch(q => (q.note?.n === note.n ? { note: null } : null)));
  };
  const perform = (c: Card) => {
    if (c.box) { fold(c.box, true); return; }
    const a = c.act!;
    if (!canAct) return;
    if (c.st === 'done' || c.st === 'wait' || c.st === 'lock') { nope(c); return; }
    if ((a.credit || a.ask) && s.sure !== c.id) {
      if (sureTimer.current) clearTimeout(sureTimer.current);
      patch({ pick: c.id, sure: c.id, drag: 0 });
      sureTimer.current = later(SURE_MS, () => patch(q => (q.sure === c.id ? { sure: null } : null)));
      return;
    }
    const before = adapter.getSnapshot(), was = round(life.stats), lastLog = before.journal.reduce((m, e) => Math.max(m, e.i), -1);
    let text = '';
    if (a.id === 'diet') {
      adapter.setDiet(gestureId(), a.key.split('@')[1] as 'usual' | 'good' | 'out');
      text = adapter.getSnapshot().journal.filter(e => e.i > lastLog).map(e => e.text).join(' ');
    } else {
      if (!adapter.buy(gestureId(), a.key)) { nope(c); return; }
      const bought = adapter.getSnapshot();
      text = (bought.lastSpend?.entries ?? []).map(e => e.text).join(' ');
      adapter.dismissLastSpend();
      for (const n of bought.notices) if (n.kind === 'spend') adapter.dismissNotice(n.id);
    }
    const after = adapter.getSnapshot().life;
    if (!after) return;
    const next = adapter.view(actsView)?.acts ?? [], again = next.find(x => x.key === a.key);
    if (a.id !== 'diet') lastDone.set(`${lifeSeq}:${a.id}`, { key: a.key, since: again?.since ?? null });
    show(c, a, text, was, round(after.stats), after.money !== life.money, !again);
  };
  /** Последствия по шагам: движок уже всё посчитал, числа догоняют их вместе с полётом. */
  const show = (c: Card, a: ActVM, text: string, was: Record<StatKey, number>, is: Record<StatKey, number>, paid: boolean, gone: boolean) => {
    const n = ++counter, diff: StatFx = {}, fly: Fly[] = [], land: { k: StatKey; d: number; ms: number }[] = [];
    for (const k of STATS) if (is[k] !== was[k]) diff[k] = is[k] - was[k];
    const ups = STATS.filter(k => (diff[k] ?? 0) > 0), slot = slots.at(Math.max(0, cards.findIndex(x => x.id === c.id)));
    STATS.forEach((k, i) => {
      const d = diff[k];
      if (!d) return;
      const count = Math.min(FLY_MAX, Math.abs(d)), to = statX(i);
      // Показатель вылетает от карты, уже вернувшейся в ряд; разные показатели выходят рядом, а не из одной точки.
      const x = slot.x + slot.w / 2 + (ups.indexOf(k) - (ups.length - 1) / 2) * 24, y = handBottom(stage, !!s.sub) - slot.h * 0.72 + slot.y;
      for (let q = 0; q < count; q++) {
        const delay = fly.length * FLY_STEP, fall = d < 0;
        fly.push(fall ? { id: `${n}${k}${q}`, k, x: to - 13, y: stage.statsY, dx: 18, dy: 110, delay, fall } : { id: `${n}${k}${q}`, k, x: x - 13, y: y - 13, dx: to - x, dy: stage.statsY - y, delay, fall });
        land.push({ k, d: Math.round((d * (q + 1)) / count) - Math.round((d * q) / count), ms: FX_AT + delay + (fall ? 60 : FLY_MS - 50) });
      }
    });
    const end = FX_AT + FLY_MS + fly.length * FLY_STEP;
    patch(q => ({
      ...close, hush: true, note: null, gone: gone ? [...q.gone, { act: { ...a, avail: false, done: true, wait: null, loop: null }, at: acts.indexOf(a) }] : q.gone,
      held: { money: paid ? q.held.money ?? life.money : q.held.money, stats: STATS.reduce<StatFx>((o, k) => ({ ...o, [k]: (q.held.stats[k] ?? 0) + (diff[k] ?? 0) }), {}) },
    }));
    if (paid) later(CASH_AT, () => patch(q => ({ held: { ...q.held, money: null }, spent: { text: a.price && !a.yearly ? a.price : null, n } })));
    if (a.id !== 'diet') {
      later(FX_AT, () => patch(q => ({ joy: true, fly: [...q.fly, ...fly] })));
      later(FX_AT + 1700, () => patch({ joy: false }));
    }
    for (const l of land) later(l.ms, () => patch(q => ({ held: { ...q.held, stats: { ...q.held.stats, [l.k]: (q.held.stats[l.k] ?? 0) - l.d } }, bump: { ...q.bump, [l.k]: diff[l.k] } })));
    if (fly.length) later(end + 500, () => patch(q => ({ fly: q.fly.filter(f => !fly.includes(f)), bump: {} })));
    later(a.id === 'diet' ? 300 : fly.length ? end - 50 : NOTE_AT, () => (text ? showNote({ n, text, key: a.key, card: c }) : patch({ hush: false })));
  };
  const repeat = (a: ActVM) => { if (canAct && a.loop) adapter.toggleHabit(gestureId(), a.loop.id); };

  /** Пауза в тратах на хобби: движок считает её покупкой за ноль, карту при этом не закрываем. */
  const pause = () => {
    if (!canAct || !adapter.buy(gestureId(), 'hobpause')) return;
    adapter.dismissLastSpend();
    for (const n of adapter.getSnapshot().notices) if (n.kind === 'spend') adapter.dismissNotice(n.id);
  };

  // ---- Фокус года ----
  const aim = (k?: string) => {
    if (s.foc !== 'in') return;
    const out = () => { patch({ foc: 'out' }); later(260, () => patch({ foc: false })); };
    if (!k || k === life.focus.current || !canAct) { out(); return; }
    adapter.setFocus(gestureId(), k);
    patch({ foc: 'chose' });
    later(320, out);
  };
  const focusNow = life.focus.options.find(o => o.k === life.focus.current) ?? null;

  // Слой выше экрана жизни: её собственный «Назад» уводит с вкладки.
  const inside = !!(s.foc || s.pick || s.sub);
  useBack(() => {
    if (s.foc) aim();
    else if (s.pick) patch(close);
    else if (s.sub) fold(s.sub, false);
    else return false;
  }, { layer: 'dialog', enabled: active && inside });

  // ---- Палец: нажать — раскрыть, вести — листать, смахнуть вверх — сделать ----
  const root = useRef<HTMLDivElement | null>(null);
  const finger = useRef<{ id: number; x: number; y: number; from: number; at: number; k: number; way: 'x' | 'y' | null; dy: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const reveal = (i: number) => {
    const c = cards[i];
    if (!c || s.pick === c.id) return;
    patch({ pick: c.id, sure: null, drag: 0 });
    try { navigator.vibrate?.(6); } catch { /* без отдачи */ }
  };
  // Карта раскрывается под пальцем, и касание, которое её открыло, досталось бы её же кнопке «Сделать».
  // Нажатие засчитывается, только если палец опустился там же, где поднялся. Клавиатура (detail 0) идёт как есть.
  const downOn = useRef<Element | null>(null);
  const zone = (el: EventTarget) => (el as Element).closest('button, .ax-scene');
  const onlyWhole = (e: MouseEvent) => { if (e.detail !== 0 && zone(e.target) !== downOn.current) e.stopPropagation(); };
  const press = (e: PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (finger.current || target.closest('button')) return;
    const el = target.closest<HTMLElement>('[data-i]');
    if (!el) return;
    const i = Number(el.dataset.i);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* палец уже поднят */ }
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: i, at: i, k: root.current!.getBoundingClientRect().width / FRAME_W || 1, way: null, dy: 0, timer: later(110, () => { if (finger.current) reveal(i); }) };
  };
  const slide = (e: PointerEvent<HTMLDivElement>) => {
    const g = finger.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = (e.clientX - g.x) / g.k, dy = (e.clientY - g.y) / g.k;
    if (!g.way && Math.hypot(dx, dy) > 9) { g.way = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'; clearTimeout(g.timer); reveal(g.from); }
    if (g.way === 'x') {
      const i = Math.max(0, Math.min(cards.length - 1, g.from + Math.round(dx / (slots.gap || 1))));
      if (i !== g.at) { g.at = i; reveal(i); }
    }
    if (g.way === 'y') { g.dy = Math.min(0, dy); patch({ drag: g.dy }); }
  };
  const release = (e: PointerEvent<HTMLDivElement>) => {
    const g = finger.current;
    if (!g || g.id !== e.pointerId) return;
    clearTimeout(g.timer);
    finger.current = null;
    const c = cards[g.at];
    if (!c || e.type === 'pointercancel') { patch({ drag: 0 }); return; }
    if (g.way === 'y') { if (g.dy < SWIPE_UP) perform(c); else patch({ drag: 0 }); return; }
    if (g.way) return;
    if (c.box) perform(c);
    else patch({ pick: c.id });
  };

  // Высота раскрытой карты равна высоте её содержимого.
  const [openH, setOpenH] = useState(260);
  useLayoutEffect(() => {
    const h = root.current?.querySelector<HTMLElement>('.ax-open')?.offsetHeight;
    if (h && h !== openH) setOpenH(h);
  });

  const fan = (deck: Deck, live: boolean) => {
    const sl: Slots = live ? slots : slotsOf(stage, deck.cards.length), m = deck.cards.length, bottom = handBottom(stage, deck.up);
    const over = Math.max(0, sl.w - sl.gap), open = live ? openAt : -1;
    return deck.cards.map((c, i) => {
      const p = sl.at(i), on = i === open, off = open >= 0 && !on, pose = on ? openPose(p, openH) : null;
      const style = pose
        ? { left: pose.left, top: bottom - openH + 4, width: OPEN_W, height: openH, transform: `translateY(${s.drag}px) rotate(${pose.turn + s.drag / 30}deg)` }
        : { left: p.x, top: bottom - p.h, width: p.w, height: p.h, transform: `translate(${off ? Math.sign(i - open) * 6 : 0}px, ${p.y + (off ? 12 : 0)}px) rotate(${p.r}deg)` };
      return (
        <Arc key={c.id} slot={p} bottom={bottom} i={i} on={on || c.id === deck.top} come={deck.come?.(c, i, m) ?? null} leave={deck.leave?.(c, i, m) ?? null}>
          <HandCard card={c} index={live ? i : undefined} on={on} off={off} small={sl.sm} w={sl.w} vis={sl.w - (sl.sm ? Math.min(over * 2, 12) : 0)} over={over}
            ready={on && s.drag < SWIPE_UP} style={style} fx={fxOf(c)}
            onDo={perform} onToggle={x => (x.box ? perform(x) : patch({ pick: on ? null : x.id, sure: null }))} onRepeat={repeat} onPause={pause} />
        </Arc>
      );
    });
  };

  const stats = round(life.stats), noteAct = s.note ? acts.find(a => a.key === s.note!.key) : undefined;
  const decks: Deck[] = [...s.outs, { n: s.n, cards, up: !!s.sub, top: null, come: s.come, leave: null }];
  const cls = ['ax', low && 'is-low', picked && 'is-opened', s.joy && 'is-joy'].filter(Boolean).join(' ');

  return (
    <div ref={root} className={cls} style={{ height: frame.H }} onPointerDownCapture={e => { downOn.current = zone(e.target); }} onClickCapture={onlyWhole}>
      <div className="ax-stats" style={{ top: stage.statsTop }}>
        {STATS.map(k => {
          const v = stats[k] - (s.held.stats[k] ?? 0), b = s.bump[k] ?? 0;
          return (
            <span key={k} className={`ax-stat ${b > 0 ? `is-up is-beat${Math.abs(v) % 2}` : b < 0 ? 'is-down' : ''}`} role="img" aria-label={`${t(STAT_LABEL[k])} ${v}`}>
              <Pic src={MINI_STAT[k]} /><b>{v}</b>{b ? <em>{b > 0 ? '+' : '−'}{Math.abs(b)}</em> : null}
            </span>
          );
        })}
      </div>
      <div className="ax-wallet" style={{ top: stage.walletTop }}><Wallet value={s.held.money ?? life.money} spent={s.spent.text} beat={s.spent.n} /></div>
      <div className="ax-note-at" style={{ top: stage.noteTop }}>
        <NoteCard note={s.note} act={noteAct} onClose={() => patch({ note: null })} onRepeat={repeat} />
      </div>

      <div className={`ax-scene ${s.foc ? `is-focus is-${s.foc}` : ''}`} onClick={e => { if (s.sub && !s.foc && !(e.target as HTMLElement).closest('button')) fold(s.sub, false); }}>
        <i className="ax-shade" style={{ top: hero.floor - 11, width: hero.half * 1.7, marginLeft: -hero.half * 0.85 }} />
        {s.foc ? <button type="button" className="ax-empty" aria-label={t('acts.closeFocus')} onClick={() => aim()} /> : null}
        <div className="ax-hero is-alive" style={{ left: MID - (hero.height * 157) / 364, top: hero.top }}>
          <PersonFigure look={s.joy ? glad : view.me} height={hero.height} />
        </div>
        {life.focus.options.length ? <FocusThought hero={hero} current={focusNow} hidden={s.foc === 'in' || s.foc === 'chose' || s.hush || !!s.note} quick={s.hush} onOpen={() => { if (!s.foc && canAct) patch({ ...close, foc: 'in', note: null }); }} /> : null}
        {s.foc ? <FocusTiles stage={stage} hero={hero} options={life.focus.options} on={life.focus.current} onPick={aim} /> : null}
      </div>
      {picked ? <button type="button" className="ax-empty" aria-label={t('acts.closeCard')} onClick={() => patch(close)} /> : null}

      {s.sub ? (
        <div className="ax-exit" style={{ top: H - (low ? 215 : 219) }}>
          <button type="button" aria-label={t('acts.backFrom', { name: groupName(s.sub) })} onClick={() => fold(s.sub!, false)}><i className="ax-chevron" /><span>{t('acts.back')}</span></button>
        </div>
      ) : null}

      {view.open ? (
        <>
          <div className={`ax-hand ${s.outs.length ? 'is-dealing' : ''}`} onPointerDown={press} onPointerMove={slide} onPointerUp={release} onPointerCancel={release}>
            {decks.map((d, i) => {
              const live = i === decks.length - 1;
              return (
                <div key={d.n} className="ax-deck" aria-hidden={live ? undefined : true}>
                  {fan(d, live)}
                  {live && !cards.length ? <Empty key={s.suit} H={H} suit={s.suit} age={life.age} /> : null}
                </div>
              );
            })}
          </div>
          <div className="ax-suits" role="group" aria-label={t('acts.sections')} style={{ top: H - 118 - 57 }}>
            {SUITS.filter(k => k !== 'now' || now.length).map(k => {
              const on = k === s.suit, name = t(`acts.suit.${k}`);
              return (
                <button key={k} type="button" className={on ? 'is-on' : ''} aria-label={on && s.sub ? t('acts.backFrom', { name: groupName(s.sub) }) : name} aria-pressed={on} onClick={() => openSuit(k)}>
                  <Pic src={iconUrl(SUIT_ICON[k])} />{on ? <span style={{ fontSize: fitSize(name, [91, 14, 11], 600) }}>{name}</span> : null}
                </button>
              );
            })}
          </div>
        </>
      ) : <Later top={H - 330} from={YOUNG_TILL} text={t('acts.young')} />}

      {s.fly.map(f => (
        <span key={f.id} className={`ax-fly ${f.fall ? 'is-fall' : ''}`} aria-hidden="true" style={{ left: f.x, top: f.y, '--ax-dx': `${f.dx}px`, '--ax-dy': `${f.dy}px`, animationDelay: `${f.delay}ms` } as CSSProperties}>
          <img src={MINI_STAT[f.k]} alt="" style={{ animationDelay: `${f.delay}ms` }} />
        </span>
      ))}
    </div>
  );
}

/** Вместо карт: возраст, с которого раздел откроется, крупно, под ним — что откроется. */
const Later = ({ top, from, text }: { top: number; from: number; text: string }) => (
  <p className="ax-soon" style={{ top }}><b>{t('acts.from', { n: from })}</b><span>{text}</span></p>
);
function Empty({ H, suit, age }: { H: number; suit: SuitId; age: number }) {
  const from = opensAt(suit, age);
  return from ? <Later top={H - 330} from={from} text={t(`acts.suit.${suit}`)} /> : <p className="ax-none" style={{ top: H - 318 }}>{t('acts.empty')}</p>;
}

/** Запись о сделанном: держит текст, пока плавно исчезает. */
function NoteCard({ note, act, onClose, onRepeat }: { note: Note | null; act: ActVM | undefined; onClose(): void; onRepeat(a: ActVM): void }) {
  const [last, setLast] = useState(note);
  if (note && note !== last) setLast(note);
  useEffect(() => {
    if (note || !last) return;
    const id = setTimeout(() => setLast(null), NOTE_BYE_MS);
    return () => clearTimeout(id);
  }, [note, last]);
  if (!last) return null;
  return (
    <div key={last.n} className={`ax-note ${note ? '' : 'is-bye'}`} role="status">
      <span className="ax-art"><Face card={last.card} /></span>
      <div>
        <button type="button" className="ax-note__text" aria-label={t('acts.dismiss')} onClick={onClose}>{last.text}</button>
        {act?.loop ? <RepeatSwitch act={act} label={t(`${act.loop.on ? 'acts.repeats' : 'acts.repeat'}.${act.loop.every}`)} onToggle={onRepeat} /> : null}
      </div>
    </div>
  );
}
