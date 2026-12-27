// Отказ: мгновенный отклик на кнопку, которая сейчас ничего не сделает. Всё начинается вместе с нажатием: карта коротко
// качает «нет-нет»; если не хватает денег, подпрыгивает вся кнопка с ценой, а цифры в кошельке краснеют и тоже подпрыгивают.
// Общий для всех экранов, где за что-то платят.
import { isReducedMotion } from './motionPrefs';

const ID = 'refuse';
const SOFT = 'cubic-bezier(.4, 0, .4, 1)';
const SHAKE_MS = 400, BUTTON_MS = 380, CASH_MS = 460, RED_MS = 640;
/** Повороты карты: доля от TURN и время. */
const HEAD: readonly [number, number][] = [[0, 0], [1, 0.16], [-0.72, 0.4], [0.36, 0.64], [-0.12, 0.84], [0, 1]];
const TURN = 12, SHIFT = 4;

/** Быстро вверх и мягко назад с маленьким недолётом (punch scale). */
const punch = (el: Element, k: number, duration: number) =>
  el.animate([{ scale: 1, easing: 'cubic-bezier(.2, .8, .4, 1)' }, { scale: k, offset: 0.28, easing: SOFT }, { scale: 1 - (k - 1) * 0.22, offset: 0.66, easing: SOFT }, { scale: 1 }], { id: ID, duration });

/** card — карта, button — кнопка с ценой, wallet — кошелёк: два последних только тогда, когда дело в деньгах. */
export function refuse({ card, button, wallet }: { card?: Element | null; button?: Element | null; wallet?: Element | null }) {
  const sum = wallet?.querySelector('.wallet__sum'), marks = sum ? [sum, ...sum.children] : [];
  // Нажали ещё раз — отклик начинается сначала.
  for (const el of [card, button, ...marks]) el?.getAnimations().forEach(a => { if (a.id === ID) a.cancel(); });
  if (!isReducedMotion()) {
    card?.animate(HEAD.map(([v, offset]) => ({ transform: `translateX(${SHIFT * v}px) perspective(620px) rotateY(${-TURN * v}deg)`, offset, easing: SOFT })), { id: ID, duration: SHAKE_MS, composite: 'add' });
    if (button) punch(button, 1.06, BUTTON_MS);
    if (sum) punch(sum, 1.16, CASH_MS);
  }
  // В долгах кошелёк и так красный: красные цифры на нём пропали бы.
  if (wallet?.querySelector('.is-debt')) return;
  for (const el of marks) {
    const own = getComputedStyle(el).color, red = 'var(--color-wallet-short)';
    el.animate([{ color: own, easing: 'ease-out' }, { color: red, offset: 0.22 }, { color: red, offset: 0.5, easing: 'ease-in-out' }, { color: own }], { id: ID, duration: RED_MS });
  }
}
