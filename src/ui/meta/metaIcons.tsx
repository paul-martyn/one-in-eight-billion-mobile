// Иконки мета-слоя: энергия, пачка купюр, кристалл — картинки из ../gameIcons, плюс — рисунок.
// Все декоративные (aria-hidden), подписи даёт разметка.
import { GameIcon } from '../gameIcons';

/** Большая молния у плашки энергии. */
export const BoltBig = ({ size = 38 }: { size?: number }) => <GameIcon name="energy" size={size} className="meta-pill__icon" />;

/** Малая молния цены и строки ожидания. */
export const BoltSmall = ({ size = 18 }: { size?: number }) => <GameIcon name="energy" size={size} />;

/** Пачка купюр (доллары). className по умолчанию — место иконки у плашки. */
export const BanknotesBig = ({ size = 38, className = 'meta-pill__icon' }: { size?: number; className?: string }) => <GameIcon name="dollars" size={size} className={className} />;

/** Кристалл. className по умолчанию — место иконки у плашки. */
export const GemBig = ({ size = 38, className = 'meta-pill__icon' }: { size?: number; className?: string }) => <GameIcon name="gems" size={size} className={className} />;

export const PlusGlyph = () => (
  <svg width="9" height="9" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" /></svg>
);
