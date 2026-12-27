// Факт со статистикой: столбики и приглушённый мелкий текст. Один вид в журнале и в подсказке «Как в мире» на экране решения.
import { MINI } from '../../../ui/miniIcons';

export const FactLine = ({ text }: { text: string }) => (
  <span className="sc-fact">
    <img src={MINI.stats} width="16" height="16" alt="" aria-hidden="true" />
    <span>{text}</span>
  </span>
);
