// Иконки мета-слоя: энергия, пачка купюр, кристалл — картинки из ../gameIcons, плюс — рисунок.
// Все декоративные (aria-hidden), подписи даёт разметка.
import { GameIcon } from '../gameIcons';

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
  <svg width={width} height={(width * 17) / 21} viewBox="0 0 21 17" aria-hidden="true"><rect x="1" y="1" width="19" height="15" rx="4" fill="#ff6b5e" stroke="#2b1f1a" strokeWidth="1.8" /><path d="M8.4 5.2v6.6l5.4-3.3Z" fill="#ffffff" stroke="#ffffff" strokeWidth="1.4" strokeLinejoin="round" /></svg>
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
