// Отказ: мгновенный отклик на кнопку, которая сейчас ничего не сделает. Всё начинается вместе с нажатием: карта коротко
// качает «нет-нет»; если не хватает денег, подпрыгивает вся кнопка с ценой, а кошелёк тоже подпрыгивает и слегка краснеет.
// Общий для всех экранов, где за что-то платят.
import { isReducedMotion } from './motionPrefs';

const ID = 'refuse';
const SOFT = 'cubic-bezier(.4, 0, .4, 1)';
const SHAKE_MS = 400, BUTTON_MS = 380, WALLET_MS = 420, BLUSH_MS = 560;
/** Повороты карты: доля от TURN и время. */
const HEAD: readonly [number, number][] = [[0, 0], [1, 0.16], [-0.72, 0.4], [0.36, 0.64], [-0.12, 0.84], [0, 1]];
const TURN = 12, SHIFT = 4;

/** Быстро вверх и мягко назад с маленьким недолётом (punch scale). */
const punch = (el: Element, k: number, duration: number) =>
  el.animate([{ scale: 1, easing: 'cubic-bezier(.2, .8, .4, 1)' }, { scale: k, offset: 0.28, easing: SOFT }, { scale: 1 - (k - 1) * 0.22, offset: 0.66, easing: SOFT }, { scale: 1 }], { id: ID, duration });

/** card — карта, button — кнопка с ценой, wallet — кошелёк: два последних только тогда, когда дело в деньгах. */
export function refuse({ card, button, wallet }: { card?: Element | null; button?: Element | null; wallet?: Element | null }) {
  const purse = wallet?.querySelector('.wallet__body'), blush = wallet?.querySelector('.wallet__blush');
  // Нажали ещё раз — отклик начинается сначала.
  for (const el of [card, button, purse, blush]) el?.getAnimations().forEach(a => { if (a.id === ID) a.cancel(); });
  blush?.animate([{ opacity: 0, easing: 'ease-out' }, { opacity: 0.7, offset: 0.2 }, { opacity: 0.7, offset: 0.45, easing: 'ease-in-out' }, { opacity: 0 }], { id: ID, duration: BLUSH_MS });
  if (isReducedMotion()) return;
  card?.animate(HEAD.map(([v, offset]) => ({ transform: `translateX(${SHIFT * v}px) perspective(620px) rotateY(${-TURN * v}deg)`, offset, easing: SOFT })), { id: ID, duration: SHAKE_MS, composite: 'add' });
  if (button) punch(button, 1.06, BUTTON_MS);
  if (purse) punch(purse, 1.12, WALLET_MS);
}
