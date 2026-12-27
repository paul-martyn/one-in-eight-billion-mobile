// Шапка вкладки «Жизнь» (LiveCute холста, вариант B2): светлый фон с мягким светом за
// семьёй, наверху — четыре показателя силуэтами с числом внутри, на земле — люди дома
// (sceneModel оригинала) из генератора персонажей, справа внизу — круглые кнопки в ряд:
// пауза и «до следующего решения» (17.11: выбора скорости нет). Полосы жизни, плашки места и кнопки меню
// в этом варианте нет; возраст виден в заголовках журнала. Пока детали персонажей
// грузятся — инициал игрока в круге.
import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { gestureId, useAdapter } from '../../../adapters/useGame';
import type { LifeVM } from '../../../adapters/viewModels';
import { householdScene } from '../../../adapters/vm/appearance';
import type { StatKey } from '../../../ui/components';
import { useReducedMotion } from '../../../ui/motionPrefs';
import { useSharedCoreView } from '../../../ui/people/hooks';
import { Household, type HouseholdMemberView } from '../../../ui/people/Household';
import { IconGauge } from '../../../ui/IconGauge';
import { STAT_GAUGE } from '../../../ui/lifeIcons';
import { FastGlyph, PauseGlyph, PlayGlyph } from './lifeIcons';

/** Кристалл над игроком (холст v322): «это вы», без подписи. Перед решением на его месте всплывает мысль. */
function Crystal({ calling }: { calling: boolean }) {
  return (
    <span className={`lt-mark${calling ? ' is-calling' : ''}`} aria-hidden="true">
      <span className="lt-gem">
      <svg width="14" height="20" viewBox="0 0 18 26">
        {/* Тень нарисована двумя полупрозрачными силуэтами: фильтр над движущимся значком пересчитывался бы каждый кадр. */}
        <path className="lt-gem__shade" d="M9 3.8 L16.8 15.6 L9 27.4 L1.2 15.6 Z" strokeWidth="1.6" strokeLinejoin="round" />
        <path className="lt-gem__shade" d="M9 3.8 L16.8 15.6 L9 27.4 L1.2 15.6 Z" strokeWidth="4.4" strokeLinejoin="round" />
        <path d="M9 1.2 L1.2 13 L9 24.8 Z" fill="#9be57a" />
        <path d="M9 1.2 L16.8 13 L9 24.8 Z" fill="#62c43f" />
        <path d="M1.2 13 H16.8" stroke="#2f5a17" strokeWidth="1.1" opacity="0.35" />
        <path d="M9 1.2 L16.8 13 L9 24.8 L1.2 13 Z" fill="none" stroke="#2f5a17" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      </span>
      {calling ? <span className="lt-idea"><b>?</b><i /></span> : null}
    </span>
  );
}

/** Повторное нажатие на переключатель в пределах 350 мс игнорируется. */
function useTapGuard(ms = 350) {
  const last = useRef(-Infinity);
  return () => {
    const now = performance.now();
    if (now - last.current < ms) return false;
    last.current = now;
    return true;
  };
}

/** Порядок показателей. */
const STATS: readonly StatKey[] = ['hl', 'h', 'sm', 'so'];
const SIZE = 48;

/** Прибавка приходит по единице и видна сразу, потеря убывает не спеша: чем она больше, тем дольше. */
const UP_MS = 160, DOWN_MS = 800, DOWN_STEP_MS = 100, DOWN_MAX_MS = 1500;
/** Число и заливка идут вместе. При входе на вкладку — сразу настоящее значение. */
function useSmooth(value: number, reduced: boolean): number {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(() => {
    const a = at.current;
    if (a === value) return;
    const ms = value > a ? UP_MS : Math.min(DOWN_MAX_MS, DOWN_MS + (a - value) * DOWN_STEP_MS);
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = reduced ? 1 : Math.min(1, Math.max(0, (now - t0) / ms));
      at.current = p < 1 ? a + (value - a) * p : value;
      setShown(at.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);
  return shown;
}

/** Показатель: иконка заполняется по значению, число — внутри. Подписи «+1» и «−4» рисует useStatFlights. */
function TopStat({ stat: key, value }: { stat: StatKey; value: number }) {
  const n = useSmooth(value, useReducedMotion());
  return (
    <span className="lt-stat" data-stat={key} role="meter" aria-label={t(`stat.${key}`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <span className="lt-stat__art" aria-hidden="true"><IconGauge art={STAT_GAUGE[key]} size={SIZE} share={n / 100} /></span>
      <b className="lt-stat__n" aria-hidden="true">{Math.round(n)}</b>
    </span>
  );
}

/**
 * over — жизнь закончилась (snapshot.lifePhase 'dead'): кнопки времени скрыты,
 * сцена приглушена, значок «You» гаснет.
 */
export function Scene({ life, stats, enabled, over, calling, instant, delay, onBusy }: {
  /** Показатели, какими их видно сейчас (useStatFlights). */
  life: LifeVM; stats: Record<StatKey, number>; enabled: boolean; over: boolean; calling: boolean;
  /** Перемены в семье: без движения, с паузой перед ним и сигнал, что показ идёт (Household). */
  instant: boolean; delay: number; onBusy: (busy: boolean) => void;
}) {
  const adapter = useAdapter();
  const guard = useTapGuard();
  // Пока открыто решение, core не принимает паузу и «до следующего решения» (время и так стоит).
  const blocked = !!life.pending || over;
  const running = !life.paused && !life.pending && !over;

  const onPause = () => {
    if (!enabled || blocked || !guard()) return;
    adapter.togglePause(gestureId());
  };
  // Выбора скорости больше нет (решение 17.11): жизнь идёт на обычной скорости ×1. Жизнь из старого сохранения с
  // другой скоростью возвращается к ×1, как только время снова может идти.
  const base = life.speeds[0];
  useEffect(() => {
    if (enabled && !blocked && base != null && life.speed !== base) adapter.setSpeed(gestureId(), base);
  }, [adapter, enabled, blocked, base, life.speed]);
  const onFast = () => {
    if (!enabled || blocked || !guard()) return;
    adapter.toggleFastForward(gestureId());
  };

  const initial = Array.from(life.given || life.name || '?')[0] ?? '?';
  const scene = useSharedCoreView(householdScene);
  const household = scene?.people;
  const members = useMemo<HouseholdMemberView[]>(
    // Семья клином: родители — дальний план, по краям (Household).
    () => (household ?? []).map(p => ({ key: p.look?.id ?? p.role, look: p.look, me: p.role === 'me', far: p.role === 'par' })),
    [household],
  );
  const homeLabel = household && household.length > 1
    ? t('peopleArt.home', { people: household.map(p => t('peopleArt.entry', { role: t(`peopleArt.role.${p.role}`), age: p.age })).join('; ') })
    : t('life.sceneLabel', { name: life.given, age: life.age, place: life.place });
  const hero = (
    <div className="lt-hero" aria-hidden="true">
      <span className="lt-hero__you">{t('life.you')}</span>
      <span className="lt-hero__disc"><span className="k-big">{initial}</span></span>
      <span className="lt-hero__shadow" />
    </div>
  );
  return (
    <header className={`lt-scene ${over ? 'is-over' : ''}`}>
      <div className="lt-art" aria-hidden="true"><span className="lt-art__light" /></div>
      <div className="lt-top" role="group" aria-label={t('life.stats', { name: life.given })}>
        {STATS.map(k => <TopStat key={k} stat={k} value={stats[k]} />)}
      </div>
      <Household members={members} lost={scene?.lost} badge={<Crystal calling={calling} />} label={homeLabel} fallback={hero} instant={instant || over} delay={delay} onBusy={onBusy} />
      {over ? null : (
        <>
          {life.fastForward && <p className="lt-ffbadge" role="status"><FastGlyph />{t('life.ffBadge')}</p>}
          <div className="lt-time">
            <button type="button" className="lt-sq" aria-label={running ? t('life.pause') : t('life.resume')} disabled={blocked} onClick={onPause}>
              {running ? <PauseGlyph /> : <PlayGlyph />}
            </button>
            <button type="button" className={`lt-sq ${life.fastForward ? 'is-on' : ''}`} aria-label={t('life.ff')} aria-pressed={life.fastForward} disabled={blocked} onClick={onFast}>
              <FastGlyph />
            </button>
          </div>
        </>
      )}
    </header>
  );
}

