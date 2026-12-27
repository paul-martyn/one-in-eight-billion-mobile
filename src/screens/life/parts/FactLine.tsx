// Факт мелким приглушённым текстом со значком. В журнале это статистика, значок — столбики; в подсказке «Как в мире» на
// экране решения бывают и законы, и советы, и цены, поэтому там значок — Земля.
import type { ReactNode } from 'react';
import { MINI } from '../../../ui/miniIcons';

export const FactLine = ({ text, icon }: { text: string; icon?: ReactNode }) => (
  <span className="sc-fact">
    {icon ?? <img src={MINI.stats} width="16" height="16" alt="" aria-hidden="true" />}
    <span>{text}</span>
  </span>
);
