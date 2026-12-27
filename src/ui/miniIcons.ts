// Мини-версии иконок: меньше деталей, контур толще, объём как у больших, без блика. Правило — docs/activity-icons.md, «Мини-версии».
// GameIcon сам берёт мини-версию, когда размер на экране не больше MINI_MAX; лица и черепок стоят такими в любом размере.
import ad from '../design/mini/ad.webp';
import baby1 from '../design/mini/baby-1.webp';
import baby2 from '../design/mini/baby-2.webp';
import baby3 from '../design/mini/baby-3.webp';
import baby4 from '../design/mini/baby-4.webp';
import baby5 from '../design/mini/baby-5.webp';
import crime from '../design/mini/crime.webp';
import dollars from '../design/mini/dollars.webp';
import energy from '../design/mini/energy.webp';
import gems from '../design/mini/gems.webp';
import hiv from '../design/mini/hiv.webp';
import malaria from '../design/mini/malaria.webp';
import skull from '../design/mini/skull.webp';
import war from '../design/mini/war.webp';
import bag from '../design/mini/bag.webp';
import down from '../design/mini/down.webp';
import happiness from '../design/mini/happiness.webp';
import health from '../design/mini/health.webp';
import smarts from '../design/mini/smarts.webp';
import stats from '../design/mini/stats.webp';
import ties from '../design/mini/ties.webp';
import up from '../design/mini/up.webp';

/** До этого размера (в единицах кадра) показывается мини-версия. */
export const MINI_MAX = 26;
/** Пять оттенков кожи, от светлого к тёмному. */
export const MINI_BABIES = [baby1, baby2, baby3, baby4, baby5];
export const MINI = { dollars, energy, gems, skull, ad, war, hiv, malaria, crime, up, down, stats, bag };
/** Показатели героя: здоровье, счастье, знания, отношения. */
export const MINI_STAT = { hl: health, h: happiness, sm: smarts, so: ties };
