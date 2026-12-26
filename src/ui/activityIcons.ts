// Картинки занятий: какая у чего, записано в src/design/activity-icons.json, сами рисунки лежат рядом (activity-icons/).
// Файлы не входят в код: каждый загружается, когда его впервые показали или заранее попросили (warmIcons).
import registry from '../design/activity-icons.json';

const files = import.meta.glob<string>('../design/activity-icons/*.webp', { eager: true, query: '?url', import: 'default' });
const byName = new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]));

/** Адрес картинки по имени из реестра. */
export const iconUrl = (name: string): string => byName.get(name) ?? byName.get('now')!;

const focus: Record<string, string> = registry.focus;
const hobby: Record<string, string> = registry.hobby;
const sport: Record<string, string> = registry.sport;
const board: Record<string, string> = registry.boardByCountry;
const diet: Record<string, string> = registry.diet;
const action: Record<string, string> = registry.action;

export const focusIcon = (k: string): string => focus[k] ?? 'balance';
/** Хобби: у спорта своя картинка на каждый вид, у настольных игр она зависит от страны. */
export const hobbyIcon = (id: string, iso: string): string =>
  (id.startsWith('sp_') ? sport[id.slice(3)] : id === 'board' ? board[iso] ?? hobby.board : hobby[id]) ?? 'hobby';
/** Пункт магазина или его вариант: «course@tech», «checkup», «diet@good». */
export function actionIcon(key: string): string {
  const [id, option] = key.split('@');
  return (id === 'diet' ? diet[option ?? ''] : null) ?? action[key] ?? action[id!] ?? 'now';
}

const asked = new Set<string>();
/** Загрузить картинки заранее, чтобы экран открылся уже с ними. */
export function warmIcons(names: Iterable<string>): void {
  for (const url of [...names].map(iconUrl)) {
    if (asked.has(url)) continue;
    asked.add(url);
    const img = new Image();
    img.src = url;
    void img.decode().catch(() => asked.delete(url));
  }
}
