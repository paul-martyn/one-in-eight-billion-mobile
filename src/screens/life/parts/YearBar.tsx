// Полоса года на стыке сцены и плашек (холст «Жизнь · шаги», шаг 4, 17.11): во всю ширину, тёмная дорожка, жёлтая
// заливка — доля текущего года (S.t движка), слева «Возраст N», справа следующий возраст. Когда год кончается, движок
// прибавляет возраст — новая подпись въезжает снизу, заливка идёт с нуля. Пауза и решение останавливают время в движке —
// и заливку. После смерти полоса замирает и сереет вместе со сценой.
// Заливку ведёт анимация transform со скоростью года, и экран не перерисовывается из-за неё каждый кадр. Подписка на
// прогресс адаптера только сверяет её с движком: поправляет, если разошлись, и останавливает вместе со временем.
import { useEffect, useRef } from 'react';
import { t } from '../../../i18n';
import type { GameAdapter } from '../../../adapters/gameAdapter';
import { useAdapter } from '../../../adapters/useGame';

/** Допустимое расхождение заливки с движком, доля года (около 1,5 px ширины). */
const DRIFT = 0.004;
/** Движок столько молчит, мс, — время стоит. */
const STALL_MS = 120;
const FILL = [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }];

function runFill(el: HTMLElement, a: GameAdapter): () => void {
  let anim: Animation | null = null, year = 0; // year — длина года, мс
  let last = a.getProgress(), seenAt = 0, stall: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(stall);
    seenAt = 0;
    el.style.transform = `scaleX(${a.getProgress().toFixed(4)})`;
    anim?.cancel();
    anim = null;
  };
  const off = a.subscribeProgress(() => {
    const p = a.getProgress(), now = performance.now();
    if (p === last) return; // время стоит: сработает stall
    // Длина года — по самому движку, сглаженно (обычный ход, «до решения», разный темп жизни).
    const y = p > last && seenAt ? Math.max(1, now - seenAt) / (p - last) : 0;
    if (y) year = year && y < year * 3 && y > year / 3 ? year + (y - year) * 0.1 : y;
    last = p;
    seenAt = now;
    clearTimeout(stall);
    stall = setTimeout(stop, STALL_MS);
    if (!year) return;
    if (anim && Math.abs(Number(anim.currentTime ?? 0) / Number(anim.effect!.getTiming().duration) - p) < DRIFT) return;
    // Новый темп — новая анимация, а не playbackRate: с ним Safari считает анимацию в основном потоке.
    const next = el.animate(FILL, { duration: year, fill: 'both' });
    next.currentTime = p * year;
    anim?.cancel();
    anim = next;
  });
  return () => { off(); clearTimeout(stall); anim?.cancel(); };
}

export function YearBar({ age, over }: { age: number; over: boolean }) {
  const a = useAdapter();
  const fill = useRef<HTMLSpanElement | null>(null);
  // Подпись въезжает, только когда возраст сменился на глазах, не при входе на экран.
  const firstAge = useRef(age);
  useEffect(() => {
    const el = fill.current;
    if (!el) return;
    el.style.transform = `scaleX(${a.getProgress().toFixed(4)})`;
    if (over) return;
    return runFill(el, a);
  }, [a, over]);
  return (
    <div className="yb" role="img" aria-label={t('life.yearAria', { age, next: age + 1 })}>
      <span ref={fill} className="yb__fill" aria-hidden="true" />
      <b key={age} className={`yb__age${age !== firstAge.current ? ' is-pop' : ''}`} aria-hidden="true">{t('life.yearAge', { age })}</b>
      {over ? null : <b className="yb__next" aria-hidden="true">{age + 1}</b>}
    </div>
  );
}
