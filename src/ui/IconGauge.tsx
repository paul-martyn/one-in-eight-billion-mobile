// Иконка-шкала: одна картинка в двух копиях. Снизу бледная («пусто»), поверх та же цветная, открытая снизу вверх.

/** bottom и height — где на картинке рисунок внутри контура (доли стороны): от нуля до полной шкалы. */
export type GaugeArt = { full: string; empty: string; bottom: number; height: number };
/** Даже самая низкая шкала видна полоской на дне. */
const MIN_SHARE = 0.06;

/** share от 0 до 1, null — ещё не заполняется; transition — как растёт заливка (без него следует за share сразу). */
export function IconGauge({ art: { full, empty, bottom, height }, size, share, transition }: { art: GaugeArt; size: number; share: number | null; transition?: string }) {
  const level = share == null ? 0 : bottom + Math.max(MIN_SHARE, Math.min(1, share)) * height;
  // Полная шкала показывает картинку целиком, вместе с верхним контуром.
  const shown = share != null && share >= 1 ? 1 : level;
  return (
    <>
      <img src={empty} width={size} height={size} alt="" draggable={false} />
      <span className="icon-fill" style={{ height: `${(shown * size).toFixed(2)}px`, transition: transition && `height ${transition}` }}>
        <img src={full} width={size} height={size} alt="" draggable={false} />
      </span>
    </>
  );
}
