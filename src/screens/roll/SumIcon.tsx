// Иконки сводки о стране: одна картинка в двух копиях. Снизу бледная («пусто»), поверх та же цветная,
// открытая снизу вверх на долю шкалы. Файлы — src/design/country, 160 × 160; клевер — в цвете каждой ступени.
import life from '../../design/country/life.webp';
import lifeEmpty from '../../design/country/life-empty.webp';
import luckAverage from '../../design/country/luck-average.webp';
import luckEmpty from '../../design/country/luck-empty.webp';
import luckFair from '../../design/country/luck-fair.webp';
import luckGood from '../../design/country/luck-good.webp';
import luckGreat from '../../design/country/luck-great.webp';
import luckHard from '../../design/country/luck-hard.webp';
import luckVeryHard from '../../design/country/luck-veryHard.webp';
import money from '../../design/country/money.webp';
import moneyEmpty from '../../design/country/money-empty.webp';
import safety from '../../design/country/safety.webp';
import safetyEmpty from '../../design/country/safety-empty.webp';
import school from '../../design/country/school.webp';
import schoolEmpty from '../../design/country/school-empty.webp';
import type { TierKey, TipKey } from './luck';

const LUCK: Record<TierKey, string> = { great: luckGreat, good: luckGood, fair: luckFair, average: luckAverage, hard: luckHard, veryHard: luckVeryHard };

/** bottom и height — где на картинке рисунок внутри контура (доли стороны): от нуля до полной шкалы. */
const ART: Record<TipKey, { full: string; empty: string; bottom: number; height: number }> = {
  life: { full: life, empty: lifeEmpty, bottom: 0.08, height: 0.835 },
  money: { full: money, empty: moneyEmpty, bottom: 0.03, height: 0.94 },
  school: { full: school, empty: schoolEmpty, bottom: 0.12, height: 0.76 },
  safety: { full: safety, empty: safetyEmpty, bottom: 0.03, height: 0.94 },
  luck: { full: luckGreat, empty: luckEmpty, bottom: 0.03, height: 0.94 },
};
/** Даже самая низкая шкала видна полоской на дне. */
const MIN_SHARE = 0.06;

const fullOf = (k: TipKey, tier: TierKey) => (k === 'luck' ? LUCK[tier] : ART[k].full);
const Img = ({ src, size }: { src: string; size: number }) => <img src={src} width={size} height={size} alt="" draggable={false} />;

/** Полная иконка без шкалы: заголовок пояснения. */
export const SumIcon = ({ k, tier, size }: { k: TipKey; tier: TierKey; size: number }) => <Img src={fullOf(k, tier)} size={size} />;

/** Иконка-шкала: share от 0 до 1, null — ещё не заполняется; transition — как растёт заливка. */
export function SumGauge({ k, tier, size, share, transition }: { k: TipKey; tier: TierKey; size: number; share: number | null; transition: string }) {
  const { empty, bottom, height } = ART[k];
  const level = share == null ? 0 : bottom + Math.max(MIN_SHARE, Math.min(1, share)) * height;
  // Полная шкала показывает картинку целиком, вместе с верхним контуром.
  const shown = share != null && share >= 1 ? 1 : level;
  return (
    <>
      <Img src={empty} size={size} />
      <span className="sum-fill" style={{ height: `${(shown * size).toFixed(2)}px`, transition: `height ${transition}` }}>
        <Img src={fullOf(k, tier)} size={size} />
      </span>
    </>
  );
}

/** Загрузить все картинки заранее, чтобы у новой страны они не появлялись с задержкой. */
export function warmSumIcons(): void {
  for (const a of Object.values(ART)) for (const url of [a.full, a.empty]) new Image().src = url;
  for (const url of Object.values(LUCK)) new Image().src = url;
}
