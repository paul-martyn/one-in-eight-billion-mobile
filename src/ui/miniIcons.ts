// Мини-версии иконок: меньше деталей, без градиентов, контур толще. Правило — docs/activity-icons.md, «Мини-версии».
// GameIcon и лица сами берут мини-версию, когда размер на экране не больше MINI_MAX.
import baby1 from '../design/mini/baby-1.svg';
import baby2 from '../design/mini/baby-2.svg';
import baby3 from '../design/mini/baby-3.svg';
import baby4 from '../design/mini/baby-4.svg';
import baby5 from '../design/mini/baby-5.svg';
import back from '../design/mini/back.svg';
import dollars from '../design/mini/dollars.svg';
import energy from '../design/mini/energy.svg';
import gems from '../design/mini/gems.svg';
import restart from '../design/mini/restart.svg';
import skull from '../design/mini/skull.svg';

/** До этого размера (в единицах кадра) показывается мини-версия. */
export const MINI_MAX = 26;
/** Пять оттенков кожи, от светлого к тёмному. */
export const MINI_BABIES = [baby1, baby2, baby3, baby4, baby5];
export const MINI = { dollars, energy, gems, skull, back, restart };
