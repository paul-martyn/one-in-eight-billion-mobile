// Экран активностей: карты занятий по разделам. Список, цены, доступность, сроки и причины запрета берутся из движка
// (SHOP, shopItems, shopLast, shopRank, shopSets), здесь только раскладка по разделам и группам. Выполняется в песочнице
// useCoreView. Дело выполняет команда buy адаптера, питание — setDiet, повтор — toggleHabit.
import type { Top } from '../commands';
import { plain } from '../text.ts';
import { peopleAppearances, playerAppearance, strangerAppearance, type PersonLook } from './appearance.ts';
import { optionTab, spendTabOf } from './spend.ts';

export type ActSuit = 'trip' | 'work' | 'study' | 'hobby' | 'health';
export type ActGroup = 'trip' | 'abroad' | 'hometrip' | 'visittrip' | 'course' | 'uni' | 'move' | 'diet';
export type StatFx = Partial<Record<'hl' | 'h' | 'sm' | 'so', number>>;

export type ActVM = {
  /** Ключ покупки движка: «trip@fr», «checkup»; у питания — «diet@good». */
  key: string;
  /** Пункт SHOP: у его вариантов общая пауза. */
  id: string;
  suit: ActSuit;
  group: ActGroup | null;
  /** Короткое имя для словаря экрана (acts.n.*, acts.d.*). */
  label: string;
  /** Название и пояснение движка: подписи карт, которых нет в словаре. */
  name: string;
  desc: string;
  /** Уроки хобби: ключ хобби, значок у карты такой же. */
  hobby: string | null;
  /** Спутник поездки: портрет вместо значка. */
  look: PersonLook | null;
  price: string;
  /** Питание: цена за год, списывается в конце года. */
  yearly: boolean;
  credit: boolean;
  avail: boolean;
  /** Действие с последствиями, которое движок просит подтвердить (SHOP_ASK). */
  ask: boolean;
  /** Почему нельзя (эпидемия, здоровье, сроки) или почему не хватает денег. */
  why: string;
  /** Мешают только деньги. */
  poor: boolean;
  /** Возраст, когда это делали в последний раз. */
  since: number | null;
  /** Лет до следующего раза; Infinity — учёба, на которую уже записались. */
  wait: number | null;
  /** Это сделано: за ним и идёт пауза. У вариантов — если движок помнит, какой выбрали. */
  done: boolean;
  /** Питание: так едят сейчас. */
  on: boolean;
  /** Повтор: автопривычка движка, доступная этой карте. */
  loop: { id: string; on: boolean; every: 1 | 2; free: boolean; rule: 'triple' | 'year' } | null;
  /** Хобби: можно остановить траты на него (пауза движка hobpause общая для всех хобби). */
  pause: { on: boolean } | null;
  /** Аренда рядом с работой: насколько дороже в год. */
  rent: string;
};

export type ActsVM = {
  /** Занятия открыты (с 6 лет, пока жизнь идёт). */
  open: boolean;
  acts: ActVM[];
  /** Что стоит сделать сейчас: ключи по важности движка (shopRank). */
  now: string[];
  me: PersonLook | null;
  /** Страна, где живёт герой: от неё зависит значок настольных игр. */
  iso: string;
};

const SUIT: Record<string, ActSuit> = {
  trip: 'trip', abroad: 'trip', hometrip: 'trip', visittrip: 'trip', moveplan: 'trip',
  jobhunt: 'work', bizplan: 'work', runprep: 'work', dreamjob: 'work', workback: 'work', workagain: 'work', broker: 'work',
  course: 'study', ged: 'study', nightgrad: 'study', openuni: 'study', nightuni: 'study',
  gear: 'hobby', hobpause: 'hobby', donate: 'hobby', hschend: 'hobby', hschagain: 'hobby', lottostop: 'hobby',
  checkup: 'health', assess: 'health', quitsmoke: 'health', quitdrink: 'health',
};
const GROUP: Record<string, ActGroup> = {
  trip: 'trip', abroad: 'abroad', hometrip: 'hometrip', visittrip: 'visittrip', course: 'course', nightuni: 'uni', openuni: 'uni', nightgrad: 'uni', moveplan: 'move',
};
/** Автопривычка пункта: срок и правило денег. У повторов из autoItem после покупки должен остаться средний доход за год. */
const LOOP: Record<string, { id: string; every: 1 | 2; rule: 'triple' | 'year' }> = {
  trip: { id: 'tripauto', every: 1, rule: 'year' }, abroad: { id: 'abroadauto', every: 2, rule: 'year' }, gear: { id: 'gearauto', every: 1, rule: 'year' },
  donate: { id: 'donateauto', every: 1, rule: 'triple' },
  course: { id: 'courseauto', every: 2, rule: 'triple' }, checkup: { id: 'checkauto', every: 1, rule: 'triple' }, jobhunt: { id: 'huntauto', every: 2, rule: 'triple' },
};
const DIET = [['usual', 0], ['good', 0.015], ['out', 0.035]] as const;
const NOW_MAX = 5;
/** Пауза длиннее жизни: учёба, на которую записываются один раз. */
const FOREVER = 50;

/** Какой вариант пункта сделали последним, если движок это помнит. */
function lastOption(T: Top, id: string): string | null {
  const f = T.S.flags;
  if (id === 'trip') return f.tripW ?? null;
  if (id === 'abroad') return f.tripWA ?? null;
  if (id === 'gear') {
    const act = f.gearAct;
    if (typeof act === 'string' && act.startsWith('hobby:')) {
      const at = T.S.hobbies.findIndex((h: { id: string }) => h.id === act.slice(6));
      return at < 0 ? null : T.gearOpt(at);
    }
    return act === undefined ? null : act === null ? 'new' : 'pet';
  }
  return null;
}
/** С каким вариантом сработает повтор. */
const loopOption = (T: Top, id: string): string | null =>
  id === 'trip' ? T.tripAutoW() : id === 'abroad' ? T.tripAutoW(1) : id === 'gear' ? T.gearAutoW() : id === 'course' ? 'c' : null;

/** Кто едет: имя для словаря и портрет. */
function companion(T: Top, looks: Record<string, PersonLook>, me: PersonLook | null, opt: string): { label: string; look: PersonLook | null } {
  const S = T.S, fam = S.fam;
  const kid = (grown: boolean) => {
    const i = (fam.kids as Record<string, any>[]).findIndex(k => k.alive && !k.away && !k.abroad && (S.age - k.bornAt >= 18) === grown);
    return i < 0 ? null : looks[`kid:${i}`] ?? null;
  };
  switch (opt) {
    case 'fam': return { label: 'fam', look: kid(false) };
    case 'kids': return { label: 'kids', look: kid(true) };
    case 'pt': return { label: 'pt', look: looks.partner ?? null };
    case 'w2': return { label: 'w2', look: looks.wife2 ?? null };
    case 'date': return { label: 'date', look: looks.dating ?? null };
    case 'fr': return { label: 'fr', look: strangerAppearance(T) };
    case 'par': {
      const mom = !!fam.mom?.alive && !fam.mom.absent, dad = !!fam.dad?.alive && !fam.dad.absent;
      return { label: mom && dad ? 'par' : mom ? 'mom' : 'dad', look: (mom ? looks.mom : looks.dad) ?? null };
    }
    case 'sib': {
      const sibs = T.sibTripList() as { i: number; sex: string }[];
      return { label: sibs.length > 1 ? 'sibs' : sibs[0]?.sex === 'F' ? 'sis' : 'bro', look: sibs[0] ? looks[`sib:${sibs[0].i}`] ?? null : null };
    }
    default: return { label: T.S.sex === 'F' ? 'solof' : 'solo', look: me };
  }
}

export function actsView(T: Top): ActsVM | null {
  const S = T.S;
  if (!S || S.phase !== 'life') return null;
  const me = playerAppearance(T);
  const money = (n: number) => plain(T.wonStr(n));
  const out: ActsVM = { open: !!T.shopCan(), acts: [], now: [], me, iso: String(T.C().iso ?? '') };
  if (!out.open) return out;
  const looks = peopleAppearances(T);
  const habits = new Map((T.shopSets() as { id: string; on: boolean }[]).map(h => [h.id, h.on]));
  const items = (T.shopItems() as Record<string, any>[])
    .filter(it => spendTabOf(it.id) === 'activities')
    .map(it => (it.opts ? { ...it, opts: (it.opts as Record<string, any>[]).filter(o => optionTab(o.id) !== 'people') } : it))
    .filter(it => !it.opts || it.opts.length > 0);
  // Пауза в тратах стоит переключателем на картах хобби, своя карта нужна, только если таких карт нет.
  const pausable = items.some(it => it.id === 'hobpause') && items.some(it => it.id === 'gear' && it.opts?.some((o: { id: string }) => o.id.startsWith('gear@lv')));

  for (const it of items) {
    if (pausable && it.id === 'hobpause') continue;
    const shop = (T.SHOP as Record<string, any>[]).find(x => x.id === it.id);
    const last = shop ? T.shopLast(shop) : null;
    const left = shop && last != null ? shop.cd - (S.age - last) : 0;
    const wait = left > FOREVER ? Infinity : left > 0 ? left : null;
    const chosen = wait == null ? null : lastOption(T, it.id);
    const loopTo = loopOption(T, it.id);
    const loop = LOOP[it.id];
    const card = (o: Record<string, any>, opt: string | null): ActVM => {
      const trip = SUIT[it.id] === 'trip' && GROUP[it.id] !== 'move' && opt ? companion(T, looks, me, opt) : null;
      const hob = it.id === 'gear' && opt && T.gearHob && opt.startsWith('lv') ? T.gearHob(opt) : null;
      const has = loop && habits.has(loop.id) && (loopTo == null || loopTo === opt);
      const why = o.avail || wait != null ? '' : plain(it.why || (o.price > 0 ? T.payWhy(o.price) : ''));
      return {
        key: o.id, id: it.id, suit: SUIT[it.id] ?? 'work', group: GROUP[it.id] ?? null,
        label: trip ? trip.label : hob ? 'gear' : it.id === 'runprep' && T.runShownLvl() === 'local' ? 'runlocal' : it.id === 'hobpause' && S.flags.hobPause != null ? 'hobback' : it.id === 'gear' && opt === 'pet' && S.pet ? 'pet2' : o.id,
        name: plain(T.capS(hob ? T.hobbyName(hob.id) : o.n)), desc: plain(it.d), hobby: hob ? String(hob.id) : null, look: trip && opt !== 'solo' ? trip.look : null,
        price: o.price > 0 ? money(o.price) : '', yearly: false, credit: !!o.credit, avail: !!o.avail, ask: !!T.SHOP_ASK.get(o.id),
        why, poor: !!why && !it.why, since: last ?? null,
        wait, done: wait != null && (opt == null || chosen === opt), on: false,
        loop: has ? { id: loop.id, on: !!habits.get(loop.id), every: loop.every, free: !(o.price > 0), rule: loop.rule } : null,
        pause: hob && pausable ? { on: S.flags.hobPause != null } : null,
        rent: o.id === 'moveplan@near' && !(S.house > 0) ? money(T.med() * 0.04) : '',
      };
    };
    if (it.opts) for (const o of it.opts as Record<string, any>[]) out.acts.push(card(o, String(o.id).split('@')[1] ?? null));
    else out.acts.push(card(it, null));
  }
  // Питание меняется сразу, а деньги списывает годовой расчёт: 1,5 % или 3,5 % среднего дохода в стране.
  if (S.age >= 18) {
    const cur = S.flags.diet || 'usual', base = T.incomeAt(T.C(), 0.5);
    for (const [k, share] of DIET) {
      out.acts.push({
        key: `diet@${k}`, id: 'diet', suit: 'health', group: 'diet', label: `diet@${k}`, name: k, desc: '', hobby: null, look: null, price: share ? money(base * share) : '',
        yearly: true, credit: false, avail: true, ask: false, why: '', poor: false, since: null, wait: null, done: false, on: cur === k, loop: null, pause: null, rent: '',
      });
    }
  }

  const ready = new Set(out.acts.filter(a => a.avail).map(a => a.key));
  out.now = items
    .map((it, i) => ({ it, i, rank: Number(T.shopRank(it)) || 0 }))
    .filter(x => x.rank > 0)
    .sort((a, b) => b.rank - a.rank || a.i - b.i)
    .map(({ it }) => {
      const keys = it.opts ? (it.opts as { id: string }[]).map(o => o.id).filter(k => ready.has(k)) : ready.has(it.id) ? [it.id as string] : [];
      const own = `${it.id}@${loopOption(T, it.id)}`;
      return keys.includes(own) ? own : keys[0];
    })
    .filter((k): k is string => !!k)
    .slice(0, NOW_MAX);
  return out;
}

/** Копий жизни на одну примерку: у части дел исход случайный, показываем только то, что случилось каждый раз. */
const TRIES = 3;

/**
 * Что дело даст показателям: движок выполняет его на копии жизни. Настоящая жизнь и её случайность не затронуты.
 * Журнал в копию почти не берётся: он большой, а делам нужен только хвост.
 */
export function actEffects(T: Top, key: string): StatFx {
  const fx: StatFx = {};
  if (!key || key.startsWith('diet@')) return fx;
  const real = T.S, light = { ...real, log: (real.log as unknown[]).slice(-20) };
  const runs: Record<string, number>[] = [];
  try {
    for (let i = 0; i < TRIES; i++) {
      const S = (T.S = structuredClone(light)), before = { ...S.st };
      const done = T.buyShop(key);
      T.fxEnd();
      if (!done) return fx;
      runs.push(Object.fromEntries(['hl', 'h', 'sm', 'so'].map(k => [k, Math.round(S.st[k] - before[k])])));
    }
  } catch {
    return fx;
  } finally {
    T.S = real;
  }
  for (const k of ['hl', 'h', 'sm', 'so'] as const) {
    const v = runs.map(r => r[k]!);
    const sure = v.every(x => x > 0) ? Math.min(...v) : v.every(x => x < 0) ? Math.max(...v) : 0;
    if (sure) fx[k] = sure;
  }
  return fx;
}
