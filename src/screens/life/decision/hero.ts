// Герой экрана решений: сколько места он займёт. Рисует его PersonFigure — тот же человек, что в сцене «Жизни».
import { BODY_BOX } from '../../../ui/peeps/peeps';

/** Рост от подошв до верха причёски в единицах рамки тела — по самому рисунку: у детей и пышных причёсок он свой. */
export function tallOf(figure: Element | null | undefined): number {
  const g = figure?.querySelector<SVGGElement>('svg > g');
  const m = g?.transform.baseVal.consolidate()?.matrix;
  if (!g || !m) return BODY_BOX.feet;
  // Рамка рисунка начинается на 14 единиц выше нуля (viewBox в bodyOf).
  return Math.max(40, BODY_BOX.feet - 14 - (m.f + m.d * g.getBBox().y));
}
