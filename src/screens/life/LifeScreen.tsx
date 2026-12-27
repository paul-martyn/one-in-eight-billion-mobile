// Экран жизни: хост пяти вкладок со стикер-меню (LiveCute.dc.html, menu=stickers),
// экран решения и окно паузы, всплывающие сообщения, «Skip to the end» и окно смерти
// (frames pause/died, v107). Состояние игры живёт в адаптере; здесь только
// выбор вкладки (во flow), правило часов и показ окон.
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import spec from '../../design/motion.json';
import { t } from '../../i18n';
import { gestureId, useAdapter, useSnapshot } from '../../adapters/useGame';
import { StickerBar, type TabId } from '../../ui/components';
import { useReducedMotion } from '../../ui/motionPrefs';
import type { LifeTab as LifeTabId } from '../../flow/flow';
import { useBack } from '../../flow/useBack';
import type { ScreenProps } from '../registry';
import type { TabProps } from './tabs/types';
import { PeopleTab } from './tabs/PeopleTab';
import { ActivitiesTab } from './tabs/ActivitiesTab';
import { MoneyTab } from './tabs/MoneyTab';
import { OddsTab } from './tabs/OddsTab';
import { LifeTab } from './LifeTab';
import { DecisionLayer } from './decision/DecisionLayer';
import { PauseDialog } from './parts/PauseDialog';
import { LifeToasts } from './parts/LifeToasts';
import { DeathLayer, LifeOverBar } from './parts/DeathLayer';
import { SkipLayer } from './parts/SkipLayer';
import { useDocumentVisible } from './parts/lifeHooks';
import './life.css';

const TABS: Record<LifeTabId, ComponentType<TabProps>> = {
  people: PeopleTab,
  activities: ActivitiesTab,
  life: LifeTab,
  money: MoneyTab,
  odds: OddsTab,
};
const TAB_MS = spec.screenTransitions.find(x => x.id === 'screen.tab')?.durationMs ?? 220;
const TAB_EASE = spec.easing.ease as [number, number, number, number];

/** Последняя запись прочитана; мысль над героем видна до открытия решения. */
const CALL_AFTER_MS = 450, CALL_MS = 850;

/**
 * Решение не выскакивает: журнал сначала показывает накопившиеся записи, потом над героем всплывает мысль с вопросом, и
 * только затем экран меняется. Время в игре уже стоит.
 */
function useDecisionCall(asking: boolean, busy: boolean, reduced: boolean): 'wait' | 'call' | 'open' {
  const [step, setStep] = useState<'wait' | 'call' | 'open'>('wait');
  if (!asking && step !== 'wait') setStep('wait');
  const hold = busy && step === 'wait';
  useEffect(() => {
    if (!asking || hold || step === 'open') return;
    const id = setTimeout(() => setStep(step === 'wait' && !reduced ? 'call' : 'open'), step === 'wait' ? CALL_AFTER_MS : CALL_MS);
    return () => clearTimeout(id);
  }, [asking, hold, step, reduced]);
  return asking ? step : 'wait';
}

export function LifeScreen({ screen, nav, active }: ScreenProps) {
  const tab: LifeTabId = screen.id === 'life' ? screen.tab : 'life';
  const adapter = useAdapter();
  const snap = useSnapshot();
  const reduced = useReducedMotion();
  const visible = useDocumentVisible();
  const life = snap.life;

  const dead = snap.lifePhase === 'dead';
  const skipping = snap.skipping;

  // Правило часов: время идёт только на вкладке «Жизнь» видимого экрана, пока
  // не начислено принятое решение (lastChoice) и вкладка браузера видима. Решение и пауза
  // замораживают время внутри core сами (S.pending, S.paused). Во время
  // «Skip to the end» время двигает сам адаптер — часы экрана выключены.
  // Уходящая копия экрана (active=false) часы не трогает.
  const clockOn = active && tab === 'life' && !snap.lastChoice && visible && snap.lifePhase === 'life' && !skipping;
  useEffect(() => {
    if (active) adapter.setClockActive(clockOn);
  }, [adapter, active, clockOn]);
  useEffect(() => {
    if (!active) return;
    return () => adapter.setClockActive(false);
  }, [adapter, active]);

  // Переключение вкладок: смена экрана во flow без перехода хоста (kind 'none');
  // перекрёстное появление вкладки (screen.tab, 220 мс) делает сам экран, без
  // второй копии всего экрана жизни.
  const openTab = useCallback((to: LifeTabId) => nav.go({ id: 'life', tab: to }, 'none'), [nav]);

  // Две панели на время перехода: уходящая под новой, новая проявляется.
  const [panes, setPanes] = useState<{ cur: LifeTabId; prev: LifeTabId | null; switched: boolean }>({ cur: tab, prev: null, switched: false });
  if (panes.cur !== tab) setPanes({ cur: tab, prev: reduced ? null : panes.cur, switched: true });
  useEffect(() => {
    if (!panes.prev) return;
    const id = setTimeout(() => setPanes(p => ({ ...p, prev: null })), TAB_MS);
    return () => clearTimeout(id);
  }, [panes.prev, panes.cur]);
  const shown = panes.prev && panes.prev !== panes.cur ? [panes.prev, panes.cur] : [panes.cur];

  const pending = life?.pending ?? null;
  // После смерти экран решения и окно паузы не показываются: экран замирает и
  // накрывается окном смерти (LiveCute frame «died»).
  const asking = active && !!life && !dead && !skipping && !!pending;
  // Решение всегда на вкладке «Жизнь»: там герой, журнал и показатели, к которым летят изменения. Следующий вопрос
  // ждёт, пока начислится предыдущий.
  const [journalBusy, setJournalBusy] = useState(false);
  const canAsk = asking && !snap.lastChoice && tab === 'life' && !panes.prev;
  const step = useDecisionCall(canAsk, journalBusy, reduced);
  const decisionOpen = canAsk && step === 'open';
  useEffect(() => {
    if (asking && tab !== 'life') openTab('life');
  }, [asking, tab, openTab]);
  // Начисление идёт на вкладке «Жизнь» (useStatFlights) и само закрывает lastChoice; если показывать его негде — сразу.
  const award = active && tab === 'life' && !dead && !skipping;
  useEffect(() => {
    if (snap.lastChoice && !award) adapter.dismissLastChoice();
  }, [adapter, snap.lastChoice, award]);
  const pauseOpen = active && !!life && tab === 'life' && life.paused && !pending && !snap.lastChoice && snap.lifePhase === 'life' && !skipping;
  const dialogOpen = asking || pauseOpen;
  const blocked = dialogOpen || dead || skipping;
  const lookBack = useCallback(() => nav.go({ id: 'ended' }), [nav]);

  // «Назад» (Esc): с вкладки — на «Жизнь», на «Жизни» — пауза. Пока открыто окно
  // решения, идёт пропуск или жизнь закончилась, нажатие не обрабатывается.
  useBack(() => {
    if (blocked || !life) return false;
    if (tab !== 'life') { openTab('life'); return; }
    if (life.paused) return false;
    adapter.setPaused(gestureId(), true);
  }, { layer: 'screen', enabled: active });

  const labels: Record<TabId, string> = {
    people: t('tab.people'), activities: t('tab.activities'), life: t('tab.life'), money: t('tab.money'), odds: t('tab.odds'),
  };

  return (
    <main className={`screen screen--u lf ${dead ? 'is-over' : ''}${decisionOpen ? ' is-deciding' : ''}${pauseOpen || dead || skipping ? ' is-held' : ''}`} data-tab={tab}>
      <div className="lf__body" inert={blocked || undefined}>
        <div className="lf__stage">
          {shown.map(id => {
            const Tab = TABS[id];
            const current = id === panes.cur;
            return (
              <motion.div
                key={id}
                className={`lf__pane ${current ? 'is-current' : 'is-leaving'}`}
                aria-hidden={current ? undefined : true}
                inert={current ? undefined : true}
                initial={panes.switched && current && !reduced ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: TAB_MS / 1000, ease: TAB_EASE }}
              >
                <Tab active={active && current && !blocked} nav={nav} openTab={openTab} {...(id === 'life' && current ? { onBusy: setJournalBusy, calling: canAsk && step !== 'wait' } : null)} />
              </motion.div>
            );
          })}
        </div>
        {dead ? (
          // Когда жизнь закончилась, меню уступает место пути к её итогам.
          <LifeOverBar onLookBack={lookBack} />
        ) : (
          <StickerBar
            active={tab}
            labels={labels}
            onSelect={to => {
              // Переход на People, Activities или Money открывает лист «Spend & invest» оригинала (openShop).
              if (to !== 'life' && to !== 'odds' && to !== tab) adapter.openSpend(gestureId());
              openTab(to);
            }}
          />
        )}
      </div>
      {active && life && (
        <>
          <DecisionLayer open={decisionOpen} life={life} />
          <PauseDialog open={pauseOpen} life={life} nav={nav} />
        </>
      )}
      <AnimatePresence>
        {active && skipping && life ? <SkipLayer key="skip" life={life} /> : null}
      </AnimatePresence>
      {/* Окно смерти читает только снимок; новая жизнь — новая последовательность.
          Уходящая под итоги копия экрана держит окно неподвижным (settled). */}
      {dead && !skipping ? <DeathLayer key={snap.lifeSeq} onLookBack={lookBack} settled={!active} /> : null}
      {active && <LifeToasts notices={snap.notices} ended={snap.lifePhase === 'dead'} />}
    </main>
  );
}
