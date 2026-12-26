// Вспомогательные хуки экрана жизни. Только представление: состояние игры не читают и не меняют.
import { useSyncExternalStore } from 'react';
import { t } from '../../../i18n';
import { STAT_COLOR, type StatKey } from '../../../ui/components';

function subscribeVisibility(cb: () => void) {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
}
/** Видима ли вкладка браузера. */
export function useDocumentVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);
}

export const STAT_LABEL: Record<StatKey, string> = { hl: 'stat.hl', h: 'stat.h', sm: 'stat.sm', so: 'stat.so' };
/** «+3 Health» / «−4 Knowledge» (минус U+2212, как в макете). */
export function fxText(k: StatKey, d: number): string {
  const delta = d > 0 ? `+${d}` : `−${Math.abs(d)}`;
  return t('life.fxChip', { delta, stat: t(STAT_LABEL[k]) });
}
export const fxColor = (k: StatKey) => STAT_COLOR[k];
