// Иконки экрана жизни: нижнее меню, плашка занятия, вкладки журнала, четыре показателя. Объёмный стиль с тёмным
// контуром, без блика; файлы — src/design/life-icons/<имя>.webp, 160 × 160. Сердце и шапочка общие с экраном страны,
// столбики — с кнопкой «Ваши шансы».
import school from '../design/country/school.webp';
import healthEmpty from '../design/country/life-empty.webp';
import health from '../design/country/life.webp';
import stats from '../design/game-icons/stats.webp';
import activities from '../design/life-icons/activities.webp';
import focus from '../design/life-icons/focus.webp';
import happinessEmpty from '../design/life-icons/happiness-empty.webp';
import happiness from '../design/life-icons/happiness.webp';
import home from '../design/life-icons/home.webp';
import hourglass from '../design/life-icons/hourglass.webp';
import journal from '../design/life-icons/journal.webp';
import people from '../design/life-icons/people.webp';
import smartsEmpty from '../design/life-icons/smarts-empty.webp';
import smarts from '../design/life-icons/smarts.webp';
import sprout from '../design/life-icons/sprout.webp';
import tiesEmpty from '../design/life-icons/ties-empty.webp';
import ties from '../design/life-icons/ties.webp';
import wallet from '../design/life-icons/wallet.webp';
import work from '../design/life-icons/work.webp';
import type { GaugeArt } from './IconGauge';

const FILES = { people, activities, sprout, wallet, stats, school, work, home, journal, focus, hourglass, health, happiness, smarts, ties };
export type LifeIconName = keyof typeof FILES;

/** Декоративная картинка: подпись даёт разметка вокруг. */
export const LifeIcon = ({ name, size }: { name: LifeIconName; size: number }) => (
  <img className="life-icon" src={FILES[name]} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
);

/** Показатели героя: картинка и её имя. */
export const STAT_ICON_NAME = { hl: 'health', h: 'happiness', sm: 'smarts', so: 'ties' } as const;
export const STAT_GAUGE: Record<keyof typeof STAT_ICON_NAME, GaugeArt> = {
  hl: { full: health, empty: healthEmpty, bottom: 0.08, height: 0.835 },
  h: { full: happiness, empty: happinessEmpty, bottom: 0.055, height: 0.89 },
  sm: { full: smarts, empty: smartsEmpty, bottom: 0.16, height: 0.68 },
  so: { full: ties, empty: tiesEmpty, bottom: 0.035, height: 0.93 },
};

/** Загрузить все иконки заранее, чтобы экран жизни появился уже с ними. */
export function warmLifeIcons(): void {
  for (const url of [...Object.values(FILES), healthEmpty, happinessEmpty, smartsEmpty, tiesEmpty]) new Image().src = url;
}
