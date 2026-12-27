// Базовая анимация нажатия на игровой значок: пружинит сам значок, а не вся плашка.
// Дайте значку className, а кнопке — onPointerDown. Два имени анимации — чтобы она играла заново.
import { useCallback, useState } from 'react';

export function useTapBounce(): { className: string; onPointerDown: () => void } {
  const [n, setN] = useState(0);
  const onPointerDown = useCallback(() => setN(x => x + 1), []);
  return { className: n ? (n % 2 ? 'tap-bounce-a' : 'tap-bounce-b') : '', onPointerDown };
}
