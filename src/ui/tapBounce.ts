// Базовая анимация нажатия на игровой значок: пружинит сам значок, а не вся плашка.
// Дайте значку className, а кнопке — onPointerDown; bounce — то же движение без нажатия (в счётчик что-то прилетело). Два имени анимации — чтобы она играла заново.
import { useCallback, useState } from 'react';

export function useTapBounce(): { className: string; onPointerDown: () => void; bounce: () => void } {
  const [n, setN] = useState(0);
  const bounce = useCallback(() => setN(x => x + 1), []);
  return { className: n ? (n % 2 ? 'tap-bounce-a' : 'tap-bounce-b') : '', onPointerDown: bounce, bounce };
}
