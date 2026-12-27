// Знак «!» наклейкой: один рисунок и одна анимация (покачивается) на всю игру, меняется только цвет.
// Где какой цвет — docs/activity-icons.md, «Знак внимания». Стоит на глобусе окна решения, на карточке страны и у закрытых разделов «Занятий».
import './bang.css';

const BANG = 'M7 3.5h10a2.6 2.6 0 0 1 2.6 2.8l-1.3 14.6a3 3 0 0 1-3 2.7H8.7a3 3 0 0 1-3-2.7L4.4 6.3A2.6 2.6 0 0 1 7 3.5ZM7.4 29.4a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0-9.2 0Z';
/** red — «загляните, здесь подробности»; yellow — «обратите внимание»; green — «хорошая новость, можно забрать». */
const TONES = { red: '#e8452c', yellow: '#ffb916', green: '#4fae2a' };
export type BangTone = keyof typeof TONES;

/** Цветной «!», белая кайма, тёмный контур. still — без покачивания. Подпись даёт разметка вокруг. */
export const BangSticker = ({ width = 15, tone = 'red', still = false }: { width?: number; tone?: BangTone; still?: boolean }) => (
  <svg className={still ? 'bang' : 'bang bang--sway'} width={width} height={width * 1.5} viewBox="0 0 24 36" strokeLinejoin="round" aria-hidden="true">
    <path d={BANG} fill="none" stroke="var(--color-ink)" strokeWidth="9" />
    <path d={BANG} fill="none" stroke="var(--color-white)" strokeWidth="5" />
    <path d={BANG} fill={TONES[tone]} />
    <path d="M8.6 7H12" stroke="var(--color-white)" strokeOpacity="0.75" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
