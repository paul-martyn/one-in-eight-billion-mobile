// Иконки игры (не жизни персонажа): энергия, валюты, настройки, вкладки хаба.
// Объёмный стиль с тёмным контуром; файлы — src/design/game-icons/<имя>.webp, 160 × 160, рисунок до краёв.
import back from '../design/game-icons/back.webp';
import dollars from '../design/game-icons/dollars.webp';
import energy from '../design/game-icons/energy.webp';
import gems from '../design/game-icons/gems.webp';
import lives from '../design/game-icons/lives.webp';
import restart from '../design/game-icons/restart.webp';
import settings from '../design/game-icons/settings.webp';
import shop from '../design/game-icons/shop.webp';
import stats from '../design/game-icons/stats.webp';
import world from '../design/game-icons/world.webp';

import { MINI, MINI_BABIES, MINI_MAX, MINI_STAT } from './miniIcons';

const FILES = { dollars, energy, gems, lives, settings, shop, world, back, restart, stats };
export type GameIconName = keyof typeof FILES;

const mini: Partial<Record<GameIconName, string>> = { dollars: MINI.dollars, energy: MINI.energy, gems: MINI.gems, stats: MINI.stats };

/** Декоративная картинка: подпись даёт разметка вокруг. Мелкая берёт мини-версию, если она есть. */
export function GameIcon({ name, size, className = '' }: { name: GameIconName; size: number; className?: string }) {
  return <img className={`game-icon ${className}`} src={(size <= MINI_MAX && mini[name]) || FILES[name]} width={size} height={size} alt="" aria-hidden="true" draggable={false} />;
}

/** Загрузить все иконки заранее, чтобы хаб появился уже с ними. */
export function warmGameIcons(): void {
  for (const url of [...Object.values(FILES), ...Object.values(MINI), ...MINI_BABIES, ...Object.values(MINI_STAT)]) new Image().src = url;
}
