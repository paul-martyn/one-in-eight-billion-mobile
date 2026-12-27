// Раскладка экрана активностей в единицах кадра (ширина 393): места карт в ряду, героя, мысли и плиток фокуса.
import { BODY_BOX } from '../../../../ui/peeps/peeps';
import { FRAME_W, type FrameBox } from '../../../../ui/frame/Frame';

export const MID = FRAME_W / 2;
/** Карты стоят на большом круге с центром под экраном: по нему они прилетают и улетают. */
export const ARC_R = 760;
/** Внутри группы карты стоят выше: под ними кнопка «Назад». */
export const LIFT = 24;
/** Раскрытая карта. */
export const OPEN_W = 252;
const HAND_W = 367;

export type Stage = {
  /** Высота экрана над нижним краем меню, как в макете: меню занимает низ. */
  H: number;
  /** Невысокий телефон: всё компактнее. */
  low: boolean;
  statsTop: number;
  walletTop: number;
  noteTop: number;
  /** Куда прилетают показатели (центр ряда). */
  statsY: number;
};
export function stageOf({ H, top, bottom }: FrameBox): Stage {
  const h = H - bottom, low = h < 780;
  const statsTop = low ? Math.max(22, top + 6) : Math.max(46, top + 2);
  return { H: h, low, statsTop, walletTop: statsTop - 1, noteTop: statsTop + (low ? 70 : 74), statsY: statsTop + 18 };
}
export const statX = (i: number) => 28 + 64 * i;

/** Низ ряда карт. */
export const handBottom = (s: Stage, up: boolean) => s.H - (s.low ? 202 : 210) - (up ? LIFT : 0);

export type Slot = { w: number; h: number; sm: boolean; x: number; y: number; r: number; deg: number };
export type Slots = { w: number; gap: number; sm: boolean; at(i: number): Slot };
/** m карт в ряду: чем их больше, тем они уже и тем сильнее заходят друг на друга. */
export function slotsOf(s: Stage, m: number): Slots {
  const h = s.low ? 142 : 158, lap = m === 4 ? 10 : m === 5 ? 13.5 : m > 5 ? 15.5 : 8;
  const w = m > 1 ? Math.min(108, (HAND_W + (m - 1) * lap) / m) : 108, gap = m > 1 ? Math.min(w - lap, (HAND_W - w) / (m - 1)) : 0, sm = m > 4;
  return {
    w, gap, sm,
    at(i) {
      const d = i - (m - 1) / 2;
      return { w, h, sm, x: MID - w / 2 + gap * d, y: d * d * (sm ? 1.6 : 3), r: d * (sm ? 1.6 : 3.5), deg: (Math.asin((gap * d) / ARC_R) * 180) / Math.PI };
    },
  };
}
/**
 * Слой карты: каждая следующая лежит поверх предыдущей, раскрытая — поверх всех. Зависит только от места в ряду:
 * раздача, стопка и другие временные состояния сюда не входят, иначе после анимации карта перепрыгивает через соседнюю.
 * Экраны слой не задают: Arc считает его сам.
 */
export const layerOf = (i: number, on: boolean) => (on ? 40 : 10) + i;
/** Раскрытая карта держит свой наклон, но слабее, и не выходит углами за экран. */
export function openPose(p: Slot, height: number): { left: number; turn: number } {
  const turn = p.r / (1 + Math.abs(p.r) * 0.22), rad = (turn * Math.PI) / 180;
  const lim = 8 + OPEN_W / 2 + (Math.abs(Math.sin(rad)) * height) / 2;
  const x = Math.max(lim, Math.min(FRAME_W - lim, p.x + p.w / 2));
  return { left: x - Math.sin(rad) * height * 0.8 - OPEN_W / 2, turn };
}

/** Мысль: где у головы она начинается (доля роста) и насколько выше стоит верх карточки. */
export const THOUGHT_AT = 0.24, THOUGHT_UP = 131;
/** Наибольший рост героя и ширина его полуголовы при нём: в этом размере мысль нарисована один к одному. */
const VIS_MAX = 188, HALF_FULL = 82;
/** Место над головой: показатели и плитка фокуса. */
const ABOVE = 144;

/** think — масштаб мысли: она всегда в одной пропорции к голове героя. */
export type HeroBox = { think: number; floor: number; vis: number; half: number; head: number; height: number; top: number };
/** Герой: ребёнок ниже взрослого, но не вдвое. scale — рост из генератора. */
export function heroOf(s: Stage, scale: number): HeroBox {
  const floor = s.H - (s.low ? 388 : 414), air = floor - s.statsTop;
  // Рамка генератора с запасом под высокие причёски: сам человек занимает около 0,89 её высоты.
  const body = (BODY_BOX.h - 14 - 164 * (1 - scale)) * 0.89, head = (65 * scale) / body;
  // Мысль стоит у головы и не должна доставать до показателей; она растёт и уменьшается вместе с героем.
  const thought = (air - 40) / (1 - THOUGHT_AT + (THOUGHT_UP * head) / HALF_FULL);
  const vis = Math.min(VIS_MAX * (0.44 + 0.56 * scale), air - ABOVE, thought);
  const unit = vis / body, half = vis * head;
  return { think: half / HALF_FULL, floor, vis, half, head: floor - vis, height: BODY_BOX.h * unit, top: floor - BODY_BOX.feet * unit };
}

/** Плитки фокуса вокруг героя: над головой и по бокам. */
export function focusSpots(s: Stage, hero: HeroBox, n: number): { size: number; cy: number; at: [number, number][] } {
  const size = s.low ? 80 : 84, cy = hero.floor - hero.vis / 2 - 14, odd = n % 2 === 1, dy = (size + 12) / 2;
  const x = Math.min(MID - size / 2 - 5, Math.max(hero.half + size / 2 + (odd ? 24 : 14), odd ? 0 : size * 1.5 + 7));
  const up = hero.head - (odd ? 16 : 10) - size / 2, side = size / 2 + 5;
  const above: [number, number][] = odd ? [[0, up]] : [[-side, up], [side, up]];
  const two = n > 4;
  const left: [number, number][] = two ? [[4 - x, cy + dy], [-x, cy - dy]] : [[-x, cy]];
  const right: [number, number][] = two ? [[x, cy - dy], [x - 4, cy + dy]] : [[x, cy]];
  return { size, cy, at: [...left, ...above, ...right] };
}
