// Лицо малыша и череп — значки рождений и смертей (счётчики, карточка страны). Те же картинки
// планета рисует на canvas (planetCore.js); плоские, с тёмным контуром, как иконки жизни.
import baby from '../../design/faces/baby-1.webp';
import skull from '../../design/faces/skull.webp';

const glyph = (src: string, size: number) => <img className="glyph" src={src} width={size} height={size} alt="" aria-hidden="true" draggable={false} />;

export const BabyGlyph = ({ size = 40 }: { size?: number }) => glyph(baby, size);
export const SkullGlyph = ({ size = 38 }: { size?: number }) => glyph(skull, size);
