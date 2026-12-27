// «9 · Hub between lives» (HubCute холста, версия «как старт»): шестерёнка-значок и
// плашки энергии / долларов / кристаллов (snapshot.meta) сверху, под экраном — общая
// планета (PlanetStage; лица на ней можно ловить: доллар, «счастливое» — кристалл),
// подсказка за кнопкой «?», счётчики от самой планеты, «Be Born!» 196 × 70 с ценой в язычке,
// продолжение сохранённой жизни и нижнее меню Shop / World / Lives (вкладки-папки).
// Экран нарисован в кадре 393 × H; места по высоте считает layHub.
// Тап по стране на планете показывает её карточку; «!» на карточке приближает планету к стране,
// и поверх открывается страница страны (HubCountry холста): та же сводка, что на рулетке,
// «Назад» к планете и «Be born here» — жизнь в этой стране за рекламу (пока рекламы нет — без
// неё). Пока страна выбрана, «Be Born!» хаба делает то же и называет её. Хаб на это время уходит в стороны.
// «Be Born!»: при сохранённой жизни — подтверждение, затем команда startLife,
// затем уход интерфейса (hubLeave), затем рулетка.
// После прожитой жизни — окно наград «A life lived» и Claim (./Rewards.tsx), бейдж
// новых жизней на вкладке Lives (snapshot.meta.unseenLives; открытие вкладки — seeLives).
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import spec from '../../design/motion.json';
import { t, numberLocale } from '../../i18n';
import { useAdapter, useSnapshot } from '../../adapters/useGame';
import { META_RULES } from '../../adapters/meta';
import type { PastLifeVM } from '../../adapters/viewModels';
import { SoftButton } from '../../ui/components';
import { Frame, useFrame } from '../../ui/frame/Frame';
import { CtaButton, CtaCost, Since } from '../../ui/frame/parts';
import { GameIcon } from '../../ui/gameIcons';
import { MetaBar } from '../../ui/meta/Meta';
import { planetBus, usePlanetEvents } from '../../ui/planet/bus';
import { useBack } from '../../flow/useBack';
import { gestureId } from '../../adapters/useGame';
import type { Land } from '../roll/luck';
import { Summary } from '../roll/Summary';
import { CatchFlights } from './CatchFlights';
import { useCountUpProgress } from '../../ui/meta/useMeta';
import { usePeopleDrawn } from '../../ui/people/warm';
import { useTapBounce } from '../../ui/tapBounce';
import { useReducedMotion } from '../../ui/motionPrefs';
import type { ScreenProps } from '../registry';
import { NewLifeGuard, useBeBorn } from '../start/newLife';
import { RewardFlights, RewardsPopup, useLifeReward } from './Rewards';
import { fmtInt, useContinueLife } from '../start/shared';
import { extrasOf, hubNav, layHub, layHubCountry } from '../layouts';
import { capFirst } from '../start/shared';
import { PlanetHint } from './PlanetHint';
import './hub.css';

type HubTab = 'shop' | 'world' | 'lives';
const A = spec.sequences.hubArrive;
const L = spec.sequences.hubLeave;
/** Макет прячет интерфейс на первые 50 мс, затем запускает появление (HubCute SHOW_MS). */
const SHOW_MS = 50;
/** Нырок к стране длится 700 мс (planetCore); дольше этого рождение его не ждёт. */
const DIVE_WAIT_MS = 1500;
/** Сколько рождение ждёт рисунков семьи. */
const DRAWN_CAP_MS = 4000;
const bezier = (k: keyof typeof spec.easing) => `cubic-bezier(${(spec.easing[k] as number[]).join(',')})`;
const ROOT_VARS = {
  '--hub-arrive': bezier('arrive'),
  '--hub-away': bezier('away'),
  '--hub-glide': bezier('screen'),
  '--hub-top-ms': `${A.top.durationMs}ms`,
  '--hub-top-y': `${A.top.translateY[0]}px`,
  '--hub-mid-ms': `${A.counters.durationMs}ms`,
  '--hub-mid-y': `${A.counters.translateY[0]}px`,
  '--hub-mid-in': `${A.counters.delayMs}ms`,
  '--hub-cta-ms': `${A.cta.durationMs}ms`,
  '--hub-cta-scale': String(A.cta.scale[0]),
  '--hub-cta-in': `${A.cta.delayMs}ms`,
  '--hub-nav-ms': `${A.nav.durationMs}ms`,
  '--hub-nav-y': `${A.nav.translateY[0]}px`,
  '--hub-nav-in': `${A.nav.delayMs}ms`,
  '--hub-top-out': `${L.top.delayMs}ms`,
  '--hub-mid-out': `${L.counters.delayMs}ms`,
  '--hub-cta-out': `${L.cta.delayMs}ms`,
  '--hub-nav-out': `${L.nav.delayMs}ms`,
} as CSSProperties;

const TABS: { key: HubTab; color: string; label: string }[] = [
  { key: 'shop', color: '#8fd14f', label: 'hub.shop' },
  { key: 'world', color: '#ffd75a', label: 'hub.world' },
  { key: 'lives', color: '#b48cff', label: 'hub.lives' },
];

export function HubScreen({ nav, active }: ScreenProps) {
  const snap = useSnapshot();
  const adapter = useAdapter();
  const reduced = useReducedMotion();
  const uid = useId();
  const gear = useTapBounce();
  const [tab, setTab] = useState<HubTab>('world');
  const [shown, setShown] = useState(reduced);
  const [leaving, setLeaving] = useState(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const frame = useFrame();
  const livesRef = useRef<HTMLButtonElement | null>(null);
  // Команда уже применена; уход интерфейса только показывает начатую жизнь.
  const [bornIn, setBornIn] = useState<string | null>(null);
  const onStarted = useCallback((iso?: string) => {
    // Страна выбрана на планете: планета уже у неё, рулетка не нужна — дальше сразу рождение.
    // Нажали на главной кнопке, а не на странице страны: планета сначала приближается к ней.
    if (iso) { setBornIn(iso); planetBus.emit('cmd', 'dive'); return; }
    if (reduced) { nav.go({ id: 'roll' }); return; }
    setLeaving(true);
    leaveTimer.current = setTimeout(() => nav.go({ id: 'roll' }), L.navigateAfterMs);
  }, [reduced, nav]);
  const born = useBeBorn(nav, active && !leaving, onStarted);
  const busy = born.busy;
  const onContinue = useContinueLife(nav);
  const countUp = useCountUpProgress(reduced);
  const ready = snap.status === 'ready';
  const resume = snap.resume;
  const meta = born.meta;
  const reward = useLifeReward({ active, leaving, reduced, rootRef, livesRef });
  const inert = reward.modal || undefined;
  const extras = extrasOf(snap);
  const lay = layHub(frame, extras);
  const navBox = hubNav(frame);
  // Пойманные на планете лица: значок валюты пружинит, когда награда долетела.
  const [caught, setCaught] = useState({ coin: 0, gem: 0 });
  usePlanetEvents((type, payload) => {
    if (type === 'catch' && (payload === 'coin' || payload === 'gem')) setCaught(c => ({ ...c, [payload]: c[payload] + 1 }));
  }, active);

  // Страница страны: планета сообщает страну, когда начинает приближаться, «dive in» — когда приблизилась,
  // «leave» — когда начала отдаляться (страница гаснет, меню возвращается вместе с планетой), «out» — в конце.
  const [country, setCountry] = useState<{ land: Land; shown: boolean; leaving?: boolean } | null>(null);
  usePlanetEvents((type, payload) => {
    if (type === 'land') setCountry({ land: payload as Land, shown: false });
    else if (type === 'dive' && payload === 'in') setCountry(c => (c ? { ...c, shown: true } : c));
    else if (type === 'dive' && payload === 'leave') setCountry(c => (c ? { ...c, shown: false, leaving: true } : c));
    else if (type === 'dive' && payload === 'out') setCountry(null);
  }, active);
  const away = !!country && !country.leaving;
  // Страна, выбранная на планете (подсвечена): «Родиться!» относится к ней, пока выбор не снят.
  const [picked, setPicked] = useState<Land | null>(null);
  usePlanetEvents((type, payload) => { if (type === 'pick') setPicked((payload as Land | null) ?? null); }, active);
  const pickedName = picked ? capFirst(picked.short) : '';
  const byAd = !!picked || extras.byAd;
  const toPlanet = () => { if (away && !bornIn) planetBus.emit('cmd', 'undive'); };
  useBack(() => { if (!away) return false; toPlanet(); }, { layer: 'screen', enabled: active && away });
  // Свидетельство ждёт, пока планета долетит до страны (и не ждёт вечно, если она не полетела).
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!bornIn) return;
    const id = setTimeout(() => setWaited(true), DIVE_WAIT_MS);
    return () => clearTimeout(id);
  }, [bornIn]);
  // …и пока нарисована семья: её рисунки ждут конца полёта, а пустой экран рождения был бы рывком.
  const drawn = usePeopleDrawn(DRAWN_CAP_MS);
  const near = (!!country?.shown || waited) && drawn;
  // «Be born here»: жизнь уже начата в этой стране; когда досчитаны четыре жизни той же секунды — свидетельство.
  useEffect(() => {
    if (!bornIn || !near || !active || snap.lifePhase !== 'birth' || !snap.companionsReady) return;
    if (adapter.revealCertificate(gestureId())) nav.go({ id: 'certificate', filled: false }, 'birth');
  }, [bornIn, near, active, snap.lifePhase, snap.companionsReady, adapter, nav]);
  const page = layHubCountry(frame, extras);
  const countryName = country ? capFirst(country.land.short) : '';
  const nameSize = Math.max(28, Math.min(52, Math.floor(330 / Math.max(1, [...countryName].length * 0.58))));

  // Появление: интерфейс скрыт первые 50 мс, затем «съезжается» к планете.
  useEffect(() => {
    if (shown) return;
    const id = setTimeout(() => setShown(true), SHOW_MS);
    return () => clearTimeout(id);
  }, [shown]);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);

  const onSettings = () => { if (active && !leaving && !busy) nav.go({ id: 'settings' }); };
  const pick = (k: HubTab) => {
    if (leaving) return;
    setTab(k);
    // Открытая вкладка Lives снимает бейдж новых жизней (нажатие пользователя).
    if (k === 'lives' && (adapter.getSnapshot().meta?.unseenLives ?? 0) > 0) adapter.seeLives();
  };
  const open = TABS.find(x => x.key === tab) ?? TABS[1]!;
  const panelId = (k: HubTab) => `${uid}-panel-${k}`;
  const tabId = (k: HubTab) => `${uid}-tab-${k}`;

  return (
    <main className="pscreen over-planet hub" style={ROOT_VARS} data-shown={(shown && !leaving && !away) || undefined} data-leaving={leaving || undefined} data-country={away ? (country!.shown ? 'shown' : 'in') : undefined}>
      <Frame ref={rootRef}>
        <header className="hub__top" style={{ top: lay.bar }} inert={inert}>
          <button type="button" className="hub__gear" onPointerDown={gear.onPointerDown} onClick={onSettings} disabled={leaving} aria-label={t('hub.settingsOpen')}>
            <GameIcon name="settings" size={34} className={gear.className} />
          </button>
          {meta && <MetaBar className="hub__meta" meta={meta} progress={countUp} counts={reward.counts} pop={reward.landed} bump={caught} onShop={() => pick('shop')} />}
        </header>

        {tab === 'world' && (
          <section key="world" className="hub__world" role="tabpanel" id={panelId('world')} aria-labelledby={tabId('world')} inert={inert}>
            <PlanetHint planet={lay.planet} frameH={frame.H} active={active && !away && !leaving && !busy} />
            <Since className="hub__mid" style={{ top: lay.since }} />
            <div className="hub__cta" style={{ top: lay.cta }}>
              <CtaButton
                label={t('hub.bornNew')}
                sub={pickedName || undefined}
                cost={born.cost != null ? <CtaCost n={born.cost} ad={byAd} /> : undefined}
                onClick={reward.pending ? reward.openNow : () => born.request(picked?.iso)}
                disabled={!ready || busy || leaving || !!bornIn || !born.canStart}
                aria-busy={busy || undefined}
                aria-label={picked ? t('hub.bornIn', { country: picked.name }) : `${t('hub.bornNew')} ${extras.byAd ? t('hub.meta.byAd') : t('hub.meta.cost', { n: born.cost ?? 1 })}`}
              />
            </div>
            <div className="below hub__below" style={{ top: lay.below }}>
              {extras.resume && resume && (
                <SoftButton className="continue-btn" onClick={onContinue} disabled={!ready || busy || leaving}>
                  <span className="continue-btn__main">
                    {resume.phase === 'birth' ? t('hub.continueNewborn', { name: resume.name }) : t('hub.continue', { name: resume.name, age: resume.age })}
                  </span>
                  <span className="continue-btn__sub">{t('hub.continuePlace', { place: resume.place })}</span>
                </SoftButton>
              )}
            </div>
            <p className="sr-only" role="status">{busy ? t('hub.starting') : ''}</p>
          </section>
        )}
        {tab === 'lives' && (
          <section key="lives" data-hit="" className="hub__panel hub__lives scroll" style={{ top: lay.panelTop, bottom: lay.panelBottom }} role="tabpanel" id={panelId('lives')} aria-labelledby={tabId('lives')} inert={inert}>
            <LivesList lives={snap.pastLives} />
          </section>
        )}
        {tab === 'shop' && (
          <section key="shop" data-hit="" className="hub__panel hub__shop" style={{ top: lay.panelTop, bottom: lay.panelBottom }} role="tabpanel" id={panelId('shop')} aria-labelledby={tabId('shop')} inert={inert}>
            <div className="hub-card">
              <span className="hub-card__icon" aria-hidden="true"><GameIcon name="shop" size={40} /></span>
              <p className="hub-card__eyebrow">{t('hub.shop')}</p>
              <h2 className="hub-card__title">{t('hub.shopTitle')}</h2>
              <p className="hub-card__body">{t('hub.shopBody')}</p>
              <p className="hub-card__note">{t('hub.shopNote', { min: Math.round(META_RULES.refillMs / 60000), max: META_RULES.maxEnergy })}</p>
            </div>
          </section>
        )}

        {/* Страница страны: подпись и название сверху, сводка и кнопки внизу — как на рулетке */}
        <div className="hub-country" aria-hidden={!away || undefined} inert={!away || undefined}>
          <p className="hub-country__label" style={{ top: page.label }}>{t('hub.country.label')}</p>
          <p className="hub-country__name" aria-hidden="true" style={{ top: page.name, fontSize: nameSize }}>{countryName}</p>
          <p className="sr-only" role="status">{country?.shown ? t('hub.country.status', { country: country.land.name }) : ''}</p>
          <Summary land={country?.land ?? null} shown={!!country?.shown} fast style={{ bottom: page.summaryBottom }} />
          <button type="button" className="side-btn hub-country__back" style={{ top: page.cta + 3 }} onClick={toPlanet} disabled={!!bornIn || busy} aria-label={t('hub.country.back')}>
            <GameIcon name="back" size={32} />
          </button>
          <CtaButton
            className="hub-country__born"
            style={{ top: page.cta }}
            label={t('hub.country.born')}
            aria-label={t('hub.country.bornLabel')}
            onClick={() => { if (country) born.request(country.land.iso); }}
            disabled={!ready || busy || !!bornIn || !born.canStart || !country?.land.iso}
            aria-busy={busy || !!bornIn || undefined}
            cost={<CtaCost n={born.cost ?? 1} ad />}
          />
          <p className="hub-country__wait" role="status" style={{ top: page.cta + 102 }}>
            {bornIn && country?.shown ? t('roll.waitComps') : ''}
          </p>
        </div>

        <nav className="hub__nav" style={{ height: navBox.height }} aria-label={t('hub.menu')} inert={inert}>
          <div className="hub__tabs" style={{ bottom: navBox.band - 2 }} role="tablist" aria-label={t('hub.menu')}>
            {TABS.map(x => {
              const on = x.key === tab;
              return (
                <div key={x.key} className="hub-tab" data-on={on || undefined}>
                  <button
                    ref={x.key === 'lives' ? livesRef : undefined}
                    type="button"
                    role="tab"
                    id={tabId(x.key)}
                    aria-selected={on}
                    aria-controls={on ? panelId(x.key) : undefined}
                    aria-label={t(x.label)}
                    className="hub-tab__btn"
                    style={{ background: x.color }}
                    onClick={() => pick(x.key)}
                  >
                    <GameIcon name={x.key} size={28} className="hub-tab__icon" />
                    <span className="k-os hub-tab__label" aria-hidden="true">{t(x.label)}</span>
                    {x.key === 'lives' && reward.badge > 0 && (
                      <>
                        <span className="k-os hub-tab__badge" data-new={reward.landed || undefined} aria-hidden="true">{reward.badge}</span>
                        <span className="sr-only">{reward.badge === 1 ? t('hub.livesNewOne') : t('hub.livesNew', { n: reward.badge })}</span>
                      </>
                    )}
                  </button>
                  <span className="hub-tab__line" aria-hidden="true" />
                </div>
              );
            })}
          </div>
          <div className="hub__band" style={{ background: open.color, height: navBox.band }} aria-hidden="true" />
        </nav>
        {reward.shown && (
          <RewardsPopup key={reward.shown.lifeId} reward={reward.shown} closing={reward.closing} ready={reward.ready} onClaim={reward.claim} sources={reward.sources} />
        )}
        <CatchFlights rootRef={rootRef} active={active && !away} />
        {reward.flying && <RewardFlights key={reward.flying.key} run={reward.flying} />}
        <p className="sr-only" role="status">{reward.said}</p>
      </Frame>
      <NewLifeGuard {...born.guard} />
    </main>
  );
}

const INITIAL_BG = ['#ffd2c8', '#cdeaf6', '#d6f0de', '#ffe9a8', '#e6dcff'];
const DATE = { format: (date: number | Date) => new Intl.DateTimeFormat(numberLocale(), { year: 'numeric', month: 'short', day: 'numeric' }).format(date) };

/** Прожитые жизни (one8b.en.lives.v1 через snapshot.pastLives), новые сверху. */
function LivesList({ lives }: { lives: PastLifeVM[] }) {
  const count = lives.length === 1 ? t('hub.livesCountOne') : t('hub.livesCount', { n: fmtInt(lives.length), count: lives.length });
  return (
    <div className="hub-lives">
      <h2 className="hub-lives__head">
        <span>{t('hub.livesTitle')}</span>
        {lives.length > 0 && <span className="hub-lives__count">{count}</span>}
      </h2>
      {lives.length === 0 ? (
        <p className="hub-lives__empty">{t('hub.livesEmpty')}</p>
      ) : (
        <ol className="hub-lives__list">
          {lives.map((l, i) => (
            <li key={`${l.at}-${i}`} className="life-row">
              <span className="initial life-row__face" style={{ background: INITIAL_BG[i % INITIAL_BG.length] }} aria-hidden="true">
                {[...(l.name || '?')][0]}
              </span>
              <div className="life-row__text">
                <p className="life-row__name">{l.name}</p>
                <p className="life-row__meta">{l.country} · {t('hub.lifeAge', { age: l.age })}</p>
                {l.cause && <p className="life-row__line">{t('hub.lifeCause', { cause: l.cause })}</p>}
                {l.job && <p className="life-row__line">{t('hub.lifeJob', { job: l.job })}</p>}
                {Number.isFinite(l.at) && l.at > 0 && <p className="life-row__date">{t('hub.lifeDate', { date: DATE.format(new Date(l.at)) })}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="hub-lives__note">{t('hub.livesNote')}</p>
    </div>
  );
}
