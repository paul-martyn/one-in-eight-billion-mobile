// Иконки игры (не жизни персонажа): энергия, валюты, настройки, вкладки хаба, рождения и смерти.
// Объёмный стиль с тёмным контуром; файлы — src/design/game-icons/<имя>.webp, 160 × 160, рисунок до краёв.
import born from '../design/game-icons/born.webp';
import died from '../design/game-icons/died.webp';
import dollars from '../design/game-icons/dollars.webp';
import energy from '../design/game-icons/energy.webp';
import gems from '../design/game-icons/gems.webp';
import lives from '../design/game-icons/lives.webp';
import settings from '../design/game-icons/settings.webp';
import shop from '../design/game-icons/shop.webp';
import world from '../design/game-icons/world.webp';

const FILES = { born, died, dollars, energy, gems, lives, settings, shop, world };
export type GameIconName = keyof typeof FILES;

/** Декоративная картинка: подпись даёт разметка вокруг. */
export function GameIcon({ name, size, className = '' }: { name: GameIconName; size: number; className?: string }) {
  return <img className={`game-icon ${className}`} src={FILES[name]} width={size} height={size} alt="" aria-hidden="true" draggable={false} />;
}

/** Загрузить все иконки заранее, чтобы хаб появился уже с ними. */
export function warmGameIcons(): void {
  for (const url of Object.values(FILES)) new Image().src = url;
}
