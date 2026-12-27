// Иконки экрана жизни: нижнее меню, плашка занятия, вкладки журнала, четыре показателя. Объёмный стиль с тёмным
// контуром, без блика; файлы — src/design/life-icons/<имя>.webp, 160 × 160. Сердце и шапочка общие с экраном страны,
// столбики — с кнопкой «Ваши шансы». Стиль смешанный: цветная только выбранная вкладка, у остальных и у плашки занятия —
// бесцветная копия того же рисунка (<имя>-pale.webp), чтобы не отвлекать от игры.
import school from '../design/country/school.webp';
import healthEmpty from '../design/country/life-empty.webp';
import health from '../design/country/life.webp';
import stats from '../design/game-icons/stats.webp';
import activitiesPale from '../design/life-icons/activities-pale.webp';
import activities from '../design/life-icons/activities.webp';
import focusPale from '../design/life-icons/focus-pale.webp';
import focus from '../design/life-icons/focus.webp';
import happinessEmpty from '../design/life-icons/happiness-empty.webp';
import happiness from '../design/life-icons/happiness.webp';
import homePale from '../design/life-icons/home-pale.webp';
import home from '../design/life-icons/home.webp';
import hourglass from '../design/life-icons/hourglass.webp';
import journalPale from '../design/life-icons/journal-pale.webp';
import journal from '../design/life-icons/journal.webp';
import peoplePale from '../design/life-icons/people-pale.webp';
import people from '../design/life-icons/people.webp';
import schoolPale from '../design/life-icons/school-pale.webp';
import smartsEmpty from '../design/life-icons/smarts-empty.webp';
import smarts from '../design/life-icons/smarts.webp';
import sproutPale from '../design/life-icons/sprout-pale.webp';
import sprout from '../design/life-icons/sprout.webp';
import statsPale from '../design/life-icons/stats-pale.webp';
import tiesEmpty from '../design/life-icons/ties-empty.webp';
import ties from '../design/life-icons/ties.webp';
import walletPale from '../design/life-icons/wallet-pale.webp';
import wallet from '../design/life-icons/wallet.webp';
import workPale from '../design/life-icons/work-pale.webp';
import work from '../design/life-icons/work.webp';
import type { GaugeArt } from './IconGauge';

const FILES = { people, activities, sprout, wallet, stats, school, work, home, journal, focus, hourglass, health, happiness, smarts, ties };
const PALE = {
  people: peoplePale, activities: activitiesPale, sprout: sproutPale, wallet: walletPale, stats: statsPale,
  school: schoolPale, work: workPale, home: homePale, journal: journalPale, focus: focusPale,
};
export type LifeIconName = keyof typeof FILES;
export type PaleIconName = keyof typeof PALE;

const Pic = ({ src, size, className = '' }: { src: string; size: number; className?: string }) => (
  <img className={`life-icon ${className}`} src={src} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
);
/** Декоративная картинка: подпись даёт разметка вокруг. */
export const LifeIcon = ({ name, size }: { name: LifeIconName; size: number }) => <Pic src={FILES[name]} size={size} />;
/** Бесцветная копия: место не выбрано. */
export const PaleIcon = ({ name, size }: { name: PaleIconName; size: number }) => <Pic src={PALE[name]} size={size} />;
/** Иконка вкладки: при выборе плавно набирает цвет. */
export const TabIcon = ({ name, size, on }: { name: PaleIconName; size: number; on: boolean }) => (
  <span className={`tab-icon${on ? ' is-on' : ''}`} style={{ width: size, height: size }}><Pic src={PALE[name]} size={size} /><Pic src={FILES[name]} size={size} className="tab-icon__full" /></span>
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
  for (const url of [...Object.values(FILES), ...Object.values(PALE), healthEmpty, happinessEmpty, smartsEmpty, tiesEmpty]) new Image().src = url;
}
