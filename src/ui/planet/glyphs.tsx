// Лицо малыша и черепок — значки рождений и смертей: счётчики хаба, карточка страны, планета (planetCore.js).
// Рисунок один на все размеры: плоский, с толстым контуром, из мини-иконок.
import { MINI, MINI_BABIES } from '../miniIcons';

const glyph = (src: string, size: number) => <img className="glyph" src={src} width={size} height={size} alt="" aria-hidden="true" draggable={false} />;

export const BabyGlyph = ({ size }: { size: number }) => glyph(MINI_BABIES[0]!, size);
export const SkullGlyph = ({ size }: { size: number }) => glyph(MINI.skull, size);
