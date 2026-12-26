// Вкладка «Активности»: карты дел, герой с фокусом года, показатели и кошелёк (acts/ActsScreen). Данные — часть листа
// «Spend & invest» оригинала, которая относится к занятиям (adapters/vm/acts). Семейные дела — на вкладке «Люди», жильё
// и крупные траты — на «Деньгах». Вход во вкладку открывает лист движка (openSpend) — это делает стикер-меню в LifeScreen.
import { useCoreView, useSnapshot } from '../../../adapters/useGame';
import { actsView } from '../../../adapters/vm/acts';
import { t } from '../../../i18n';
import type { TabProps } from './types';
import { ActsScreen } from './acts/ActsScreen';
import './acts/acts.css';

export function ActivitiesTab({ active }: TabProps) {
  const snap = useSnapshot();
  const view = useCoreView(actsView);
  return (
    <section className="ax-tab" aria-label={t('tab.activities')}>
      {snap.life && view
        ? <ActsScreen key={snap.lifeSeq} view={view} life={snap.life} lifeSeq={snap.lifeSeq} active={active} />
        : <p className="ax-tab__none">{t('activities.unavailable')}</p>}
    </section>
  );
}
