// Иконки мета-слоя: энергия, пачка купюр, кристалл — картинки из ../gameIcons, плюс — рисунок.
// Все декоративные (aria-hidden), подписи даёт разметка.
import { GameIcon } from '../gameIcons';
import { MINI } from '../miniIcons';

/** Большая молния у плашки энергии. */
export const BoltBig = ({ size = 29 }: { size?: number }) => <GameIcon name="energy" size={size} className="meta-pill__icon meta-pill__icon--bolt" />;

/** Малая молния цены. */
export const BoltSmall = ({ size = 18 }: { size?: number }) => <GameIcon name="energy" size={size} />;

/** Пачка купюр (доллары). className по умолчанию — место иконки у плашки. */
export const BanknotesBig = ({ size = 32, className = 'meta-pill__icon' }: { size?: number; className?: string }) => <GameIcon name="dollars" size={size} className={className} />;

/** Кристалл. className по умолчанию — место иконки у плашки. */
export const GemBig = ({ size = 32, className = 'meta-pill__icon' }: { size?: number; className?: string }) => <GameIcon name="gems" size={size} className={className} />;

/** Реклама: экранчик со знаком «play». */
export const AdGlyph = ({ width = 21 }: { width?: number }) => (
  <img src={MINI.ad} width={width} height={(width * 77) / 95} alt="" aria-hidden="true" draggable={false} />
);

const PLUS = 'M20 10v20M10 20h20';

/** Ярко-зелёный плюс у иконки счётчика: контур, объём и блик — как у картинок рядом. */
export const PlusGlyph = () => (
  <svg className="meta-plus" width="17" height="17" viewBox="0 0 40 40" fill="none" strokeLinecap="round" aria-hidden="true">
    <path d={PLUS} stroke="#2b1f1a" strokeWidth="19" />
    <path d={PLUS} stroke="#3f9f1d" strokeWidth="13" />
    <path d={PLUS} transform="translate(0 -1.2)" stroke="#74dc2c" strokeWidth="10" />
    <path d="M17.6 12.5V8.6" stroke="#ffffff" strokeWidth="3" />
  </svg>
);
