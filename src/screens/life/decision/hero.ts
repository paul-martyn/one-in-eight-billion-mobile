// Герой на экране решений — тот же человек, что стоит в сцене вкладки «Жизнь»: он не перерисовывается, а едет к
// середине экрана и растёт (translate и scale в lifeTab.css), поэтому переход туда и обратно без стыка.
import { BODY_BOX } from '../../../ui/peeps/peeps';

/** Рост от подошв до верха причёски в единицах рамки тела — по самому рисунку: у детей и пышных причёсок он свой. */
export function tallOf(figure: Element | null | undefined): number {
  const g = figure?.querySelector<SVGGElement>('svg > g');
  const m = g?.transform.baseVal.consolidate()?.matrix;
  if (!g || !m) return BODY_BOX.feet;
  // Рамка рисунка начинается на 14 единиц выше нуля (viewBox в bodyOf).
  return Math.max(40, BODY_BOX.feet - 14 - (m.f + m.d * g.getBBox().y));
}

/**
 * Поставить героя: видимый рост height, подошвы на foot от низа экрана (единицы кадра 393). Место в
 * сцене берётся по offset*, без transform, поэтому расчёт верен и посреди движения.
 */
export function placeHero(screen: HTMLElement, height: number, foot: number): void {
  const me = screen.querySelector<HTMLElement>('.is-current .pa-home__p--me') ?? screen.querySelector<HTMLElement>('.is-current .lt-hero');
  if (!me) return;
  let x = me.offsetWidth / 2, y = me.offsetHeight;
  // .lt-hero стоит серединой на left: 50% (translateX в transform), offsetLeft этого не знает.
  if (me.classList.contains('lt-hero')) x = 0;
  for (let e: HTMLElement | null = me; e && e !== screen; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
  const unit = me.offsetHeight / BODY_BOX.h;
  const tall = me.classList.contains('lt-hero') ? me.offsetHeight : tallOf(me) * unit;
  screen.style.setProperty('--hero-x', `${screen.clientWidth / 2 - x}px`);
  screen.style.setProperty('--hero-y', `${screen.clientHeight - foot - y}px`);
  screen.style.setProperty('--hero-k', String(height / tall));
}
