// Карты активностей: из данных движка (adapters/vm/acts) в то, что видно на карте. Правил игры здесь нет.
import type { ActGroup, ActSuit, ActsVM, ActVM } from '../../../../adapters/vm/acts';
import { getLocale, t, tOr } from '../../../../i18n';
import { actionIcon, focusIcon, hobbyIcon } from '../../../../ui/activityIcons';
import type { PersonLook } from '../../../../adapters/vm/appearance';

export type SuitId = 'now' | ActSuit;
export const SUITS: readonly SuitId[] = ['now', 'trip', 'work', 'study', 'hobby', 'health'];
export const SUIT_ICON: Record<SuitId, string> = { now: 'now', trip: 'trip', work: 'work', study: 'learn', hobby: 'hobby', health: 'health' };
const GROUPS: readonly [ActGroup, string][] = [['trip', 'trip'], ['abroad', 'abroad'], ['hometrip', 'hometrip'], ['visittrip', 'hometrip'], ['course', 'cert'], ['uni', 'night'], ['move', 'near'], ['diet', 'good']];
/** Раздел, у которого карты появляются с возрастом: до него вместо карт стоит подпись. */
const OPENS: Partial<Record<SuitId, number>> = { trip: 16, work: 18, study: 18, health: 18 };

/** sure — ждёт второго нажатия, spent — дело закончилось и больше не предлагается. */
export type CardState = 'can' | 'credit' | 'lock' | 'done' | 'wait' | 'sure';
export type Card = {
  id: string;
  suit: ActSuit;
  /** null — стопка: открывает группу. */
  act: ActVM | null;
  box: ActGroup | null;
  name: string;
  short: string;
  desc: string;
  icon: string;
  look: PersonLook | null;
  st: CardState;
  /** Надпись на кнопке. */
  go: string;
  /** Плашка внизу карты и на кнопке. Сумма — это цена, без минуса; хватает ли денег, говорит цвет. Дело ничего не стоит — плашки нет: «0 ₽» не пишем. */
  chip: { text: string; tone: 'pay' | 'debt' | 'term'; clock?: boolean; year?: boolean } | null;
  /** Сколько ждать (для карт, чьё место занято другим делом). */
  loop: boolean;
};

export const waitText = (a: ActVM) => (a.wait === null ? t('acts.done') : Number.isFinite(a.wait) ? t('acts.again', { n: a.wait }) : t('acts.enrolled'));
const termText = (a: ActVM) => (a.wait !== null && Number.isFinite(a.wait) ? t('acts.years', { n: a.wait }) : t('acts.busy'));

const key = (label: string) => label.replaceAll('@', '.');
/** Пояснения движка перечисляют условия через « · »: на карте это предложения. */
const sentences = (s: string) => s.replace(/\s·\s/g, '. ');

export const iconOf = (a: ActVM, iso: string) => (a.hobby ? hobbyIcon(a.hobby, iso) : actionIcon(a.key));
export const whoName = (a: ActVM) => tOr(`acts.n.${key(a.label)}`, a.name);
const isTrip = (a: ActVM) => a.suit === 'trip' && a.group !== 'move';

function nameOf(a: ActVM, place: 'group' | 'alone' | 'now'): { name: string; short: string } {
  if (isTrip(a) && place === 'alone') return { name: t(`acts.n.${a.group}`), short: tOr(`acts.s.${a.group}`, t(`acts.n.${a.group}`)) };
  const name = a.label === 'gear' ? a.name : whoName(a), short = tOr(a.label === 'gear' ? `acts.s.gear.${a.hobby}` : `acts.s.${key(a.label)}`, name);
  if (isTrip(a) && place === 'now') {
    // В немецком существительные пишутся с прописной и внутри фразы.
    const who = getLocale() === 'de' ? name : name.charAt(0).toLocaleLowerCase() + name.slice(1);
    return { name: t(`acts.who.${a.group}`, { who }), short: tOr(`acts.s.${a.group}`, t(`acts.n.${a.group}`)) };
  }
  return { name, short };
}
function descOf(a: ActVM): string {
  if (isTrip(a)) return t(`acts.d.${a.group}`);
  if (a.label === 'moveplan@near') return a.rent ? t('acts.d.moveplan.near', { rent: a.rent }) : t('acts.d.nearown');
  return tOr(`acts.d.${key(a.label)}`, sentences(a.desc));
}

export function cardOf(a: ActVM, view: ActsVM, sure: boolean, place: 'group' | 'alone' | 'now'): Card {
  const st: CardState = a.on || a.done ? 'done' : a.wait !== null ? 'wait' : !a.avail ? 'lock' : sure ? 'sure' : a.credit ? 'credit' : 'can';
  const diet = a.group === 'diet';
  const go = diet ? (a.on ? t('acts.current') : t('acts.choose')) : st === 'done' || st === 'wait' ? waitText(a) : st === 'lock' ? t(a.poor ? 'acts.poor' : 'acts.locked')
    : st === 'sure' ? t('acts.sure') : st === 'credit' ? t('acts.credit') : t('acts.do');
  const chip: Card['chip'] = st === 'wait' ? { text: termText(a), tone: 'term', clock: true }
    : !a.price ? null
    : a.yearly ? { text: t('acts.perYear', { price: a.price }), tone: 'pay', year: true }
    : st === 'done' ? null
    : { text: a.price, tone: a.credit || a.poor ? 'debt' : 'pay' };
  return {
    id: a.key, suit: a.suit, act: a, box: null, ...nameOf(a, place), desc: a.why && !a.poor ? a.why : descOf(a),
    icon: iconOf(a, view.iso), look: a.look, st, go, chip, loop: !!a.loop?.on,
  };
}

export type Place = { suit: SuitId; sub: ActGroup | null };
/** Карты на руке: раздел, открытая группа или «Сейчас». */
export function handOf(view: ActsVM, acts: ActVM[], now: string[], at: Place, sure: string | null): Card[] {
  const card = (a: ActVM, place: 'group' | 'alone' | 'now') => cardOf(a, view, sure === a.key, place);
  const alone = (a: ActVM) => !!a.group && acts.filter(b => b.group === a.group).length === 1;
  if (at.suit === 'now') return now.flatMap(k => { const a = acts.find(x => x.key === k); return a ? [card(a, alone(a) ? 'alone' : 'now')] : []; });
  const all = acts.filter(a => a.suit === at.suit);
  if (at.sub) return all.filter(a => a.group === at.sub).map(a => card(a, 'group'));
  const out = all.filter(a => !a.group).map(a => card(a, 'group'));
  for (const [g, icon] of GROUPS) {
    const list = all.filter(a => a.group === g);
    if (!list.length) continue;
    if (list.length === 1) { out.push(card(list[0]!, 'alone')); continue; }
    const cards = list.map(a => card(a, 'group')), first = list.find(a => a.wait !== null) ?? list[0]!;
    const waiting = g !== 'diet' && cards.every(c => c.st === 'done' || c.st === 'wait');
    out.push({
      id: g, suit: list[0]!.suit, act: null, box: g, name: groupName(g), short: tOr(`acts.s.${g}`, groupName(g)), desc: '', icon, look: null,
      st: waiting ? 'wait' : 'can', go: t('acts.open'), loop: false,
      chip: waiting ? { text: termText(first), tone: 'term', clock: true } : { text: t('acts.choices', { n: list.length }), tone: 'term' },
    });
  }
  return out;
}
export const groupName = (g: ActGroup) => t(`acts.n.${g}`);
/** Свои занятия начинаются в этом возрасте. */
export const YOUNG_TILL = 6;
/** Возраст, с которого откроется пустой раздел; null — раздел открыт, но делать в нём пока нечего. */
export function opensAt(suit: SuitId, age: number): number | null {
  const from = OPENS[suit];
  return from && age < from ? from : null;
}

/** Все картинки экрана: готовятся до того, как карты покажут. */
export const iconsOf = (view: ActsVM, focuses: string[]) =>
  new Set([...Object.values(SUIT_ICON), ...GROUPS.map(g => g[1]), ...focuses.map(focusIcon), ...view.acts.filter(a => !a.look).map(a => iconOf(a, view.iso))]);
