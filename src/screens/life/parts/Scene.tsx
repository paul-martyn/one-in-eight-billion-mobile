// Шапка вкладки «Жизнь» (LiveCute холста, вариант B2): светлый фон с мягким светом за
// семьёй, наверху — четыре показателя силуэтами с числом внутри, на земле — люди дома
// (sceneModel оригинала) из генератора персонажей, справа внизу — круглые кнопки в ряд:
// пауза и «до следующего решения» (17.11: выбора скорости нет). Полосы жизни, плашки места и кнопки меню
// в этом варианте нет; возраст виден в заголовках журнала. Пока детали персонажей
// грузятся — инициал игрока в круге.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { gestureId, useAdapter } from '../../../adapters/useGame';
import type { JournalEntryVM, LifeVM } from '../../../adapters/viewModels';
import { householdScene } from '../../../adapters/vm/appearance';
import type { StatKey } from '../../../ui/components';
import { useReducedMotion } from '../../../ui/motionPrefs';
import { useSharedCoreView } from '../../../ui/people/hooks';
import { Household, type HouseholdMemberView } from '../../../ui/people/Household';
import { IconGauge } from '../../../ui/IconGauge';
import { STAT_GAUGE } from '../../../ui/lifeIcons';
import { signed, StatGlyph } from './StatChips';
import { FastGlyph, PauseGlyph, PlayGlyph } from './lifeIcons';
import type { AwardView, Landed } from './useAward';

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

/** Изменения под показателями: id — номер появления. */
export type StatFlash = Partial<Record<StatKey, { id: number; d: number }>>;
/** Порядок показателей. */
const STATS: readonly StatKey[] = ['hl', 'h', 'sm', 'so'];
const SIZE = 48;

/** Показатель меняется плавно: число и заливка идут вместе. При входе на вкладку — сразу настоящее значение. */
const CHANGE_MS = 450;
/** Прибавка («+1» и мини-иконка) взлетает к цифре; число меняется, когда она долетела. */
const HIT_MS = 520, CHIP_MS = 760;
const chipAt = (y: number, size: number, opacity: number, offset?: number): Keyframe => ({ transform: `translate(-50%, ${y}px) scale(${size})`, opacity, ...(offset === undefined ? null : { offset }) });
const RISE = [chipAt(10, 0.7, 0), chipAt(0, 1, 1, 0.24), chipAt(0, 1, 1, 0.4), chipAt(-18, 0.95, 1, 0.58), chipAt(-32, 0.5, 0, 0.72), chipAt(-32, 0.5, 0)];
const FALL = [chipAt(-34, 0.6, 0), chipAt(-20, 1, 1, 0.25), chipAt(4, 1, 1, 0.7), chipAt(12, 0.9, 0)];
function useSmooth(value: number, reduced: boolean, wait: number): number {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  // Подпись о перемене приходит следующим кадром после самого числа, поэтому ожидание читается на ходу.
  const hold = useRef(wait);
  hold.current = wait;
  useEffect(() => {
    const a = at.current;
    if (a === value) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = reduced ? 1 : Math.min(1, Math.max(0, (now - t0 - hold.current) / CHANGE_MS));
      at.current = p < 1 ? a + (value - a) * (1 - (1 - p) ** 3) : value;
      setShown(at.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);
  return shown;
}

/** Показатель: иконка заполняется по значению, число — внутри. value — без изменений, которые ещё летят. */
function TopStat({ stat: key, value, delta, hot, land }: {
  stat: StatKey; value: number; delta: { id: number | string; d: number } | null; hot: boolean; land: Landed | undefined;
}) {
  const reduced = useReducedMotion(), chip = useRef<HTMLSpanElement | null>(null), num = useRef<HTMLElement | null>(null);
  // Прибавка взлетает из-под силуэта в цифру, потеря выпадает из цифры вниз; цифра подпрыгивает в миг перемены.
  const id = delta?.id, up = !!delta && delta.d > 0, flown = !!land;
  useLayoutEffect(() => {
    if (id === undefined || reduced) return;
    const runs = [
      chip.current?.animate(up ? RISE : FALL, { duration: CHIP_MS, easing: up ? 'ease-in-out' : 'ease-in', fill: 'both' }),
      num.current?.animate([{ transform: 'none' }, { transform: 'scale(1.45)', offset: 0.4 }, { transform: 'none' }], { duration: 320, delay: up && !flown ? HIT_MS : 0, easing: 'ease-out' }),
    ];
    return () => runs.forEach(r => r?.cancel());
  }, [id, up, flown, reduced]);
  const n = useSmooth(value, reduced, up && !flown && !reduced ? HIT_MS : 0);
  return (
    <span className={`lt-stat${hot ? ' is-hot' : ''}`} data-stat={key} role="meter" aria-label={t(`stat.${key}`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <span key={land?.id ?? 0} className={`lt-stat__in${land ? (land.d > 0 ? ' is-gain' : ' is-loss') : ''}`}>
        <span className="lt-stat__art" aria-hidden="true"><IconGauge art={STAT_GAUGE[key]} size={SIZE} share={n / 100} /></span>
        <b ref={num} className="lt-stat__n" aria-hidden="true">{Math.round(n)}</b>
        {land ? <span className="lt-stat__ring" aria-hidden="true" /> : null}
      </span>
      {delta && !land ? <span ref={chip} className="lt-stat__d" aria-hidden="true">{signed(delta.d)}<StatGlyph k={key} size={18} /></span> : null}
    </span>
  );
}

/** Четыре показателя наверху. */
function TopStats({ life, waiting, flash, award }: { life: LifeVM; waiting: JournalEntryVM[]; flash: StatFlash; award: AwardView | null }) {
  // Показатель меняется вместе со своей записью: изменения записей, которые ещё ждут очереди, пока не видны. У краёв
  // шкалы ядро могло учесть меньше, чем в записи, — там значение сразу настоящее.
  const early = (key: StatKey) => {
    const v = life.stats[key];
    return v <= 0 || v >= 100 ? 0 : waiting.reduce((n, e) => n + e.fx.reduce((m, f) => (f.k === key ? m + f.d : m), 0), 0);
  };
  return (
    <div className={`lt-top${award?.flying ? ' is-gaining' : ''}`} role="group" aria-label={t('life.stats', { name: life.given })}>
      {STATS.map(stat => {
        const land = award?.landed[stat], d = flash[stat];
        return (
          <TopStat
            key={stat} stat={stat} value={Math.max(0, Math.min(100, life.stats[stat] - (award?.held[stat] ?? 0) - early(stat)))}
            delta={land ? { id: `a${land.id}`, d: land.d } : d ?? null} hot={!!award?.hot[stat]} land={land}
          />
        );
      })}
    </div>
  );
}

/**
 * over — жизнь закончилась (snapshot.lifePhase 'dead'): кнопки времени скрыты,
 * сцена приглушена, значок «You» гаснет.
 */
export function Scene({ life, waiting, enabled, over, flash, award, calling, instant, delay, onBusy }: {
  life: LifeVM; waiting: JournalEntryVM[]; enabled: boolean; over: boolean; flash: StatFlash; award: AwardView | null; calling: boolean;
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
      <TopStats life={life} waiting={waiting} flash={flash} award={award} />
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

