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
import { householdAppearances } from '../../../adapters/vm/appearance';
import type { StatKey } from '../../../ui/components';
import { useSharedCoreView } from '../../../ui/people/hooks';
import { Household, type HouseholdMemberView } from '../../../ui/people/Household';
import { SIL } from '../../birthOdds/oddsArt';
import { FastGlyph, PauseGlyph, PlayGlyph } from './lifeIcons';
import type { AwardView, Landed } from './useAward';

/** Кристалл над игроком (холст v322): «это вы», без подписи. */
function Crystal() {
  return (
    <span className="lt-gem" aria-hidden="true">
      <svg width="14" height="20" viewBox="0 0 18 26">
        <path d="M9 1.2 L1.2 13 L9 24.8 Z" fill="#9be57a" />
        <path d="M9 1.2 L16.8 13 L9 24.8 Z" fill="#62c43f" />
        <path d="M1.2 13 H16.8" stroke="#2f5a17" strokeWidth="1.1" opacity="0.35" />
        <path d="M9 1.2 L16.8 13 L9 24.8 L1.2 13 Z" fill="none" stroke="#2f5a17" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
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

export type StatFlash = { id: number; d: Partial<Record<StatKey, number>> };
/** Показатель оригинала → силуэт макета и сдвиг числа к середине силуэта. */
const STATS: { key: StatKey; art: string; dy: number }[] = [
  { key: 'hl', art: 'health', dy: -3 }, { key: 'h', art: 'joy', dy: 2 }, { key: 'sm', art: 'mind', dy: 1 }, { key: 'so', art: 'ties', dy: 5 },
];
const SIZE = 58;

/** Число показателя меняется плавно, когда до него долетело изменение (LAND_MS), иначе — сразу. */
const LAND_MS = 300;
function useLanded(value: number, land: Landed | undefined): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current;
    from.current = value;
    if (!land || a === value) { setShown(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / LAND_MS));
      setShown(a + (value - a) * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Плавно — только в момент прилёта, поэтому land — не зависимость.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return land ? shown : value;
}

/** Показатель: силуэт заполняется по значению, число — внутри. value — без изменений, которые ещё летят. */
function TopStat({ stat: { key, art, dy }, value, k, delta, hot, land }: {
  stat: (typeof STATS)[number]; value: number; k: number; delta: { id: number | string; d: number } | null; hot: boolean; land: Landed | undefined;
}) {
  const a = SIL[art]!, s = SIZE / a.box, n = useLanded(value, land);
  return (
    <span className={`lt-stat${hot ? ' is-hot' : ''}`} data-stat={key} role="meter" aria-label={t(`stat.${key}`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <span key={land?.id ?? 0} className={`lt-stat__in${land ? (land.d > 0 ? ' is-gain' : ' is-loss') : ''}`}>
        <span className="lt-stat__sil" aria-hidden="true" style={{ width: a.box, height: a.box, transform: `scale(${s})` }}>
          <span dangerouslySetInnerHTML={{ __html: a.base }} />
          <span className="lt-stat__fill" style={{ height: a.b0 + Math.max(0, Math.min(1, (value / 100) * k)) * a.span }}>
            <span dangerouslySetInnerHTML={{ __html: a.fill }} />
          </span>
        </span>
        <b className="lt-stat__n" aria-hidden="true" style={{ top: dy }}>{Math.round(n * k)}</b>
        {land ? <span className="lt-stat__ring" aria-hidden="true" /> : null}
      </span>
      {delta ? <span key={delta.id} className="lt-stat__d" data-up={delta.d > 0 || undefined} aria-hidden="true">{delta.d > 0 ? `+${delta.d}` : `−${Math.abs(delta.d)}`}</span> : null}
    </span>
  );
}

/** Четыре показателя наверху. */
function TopStats({ life, k, flash, award }: { life: LifeVM; k: number; flash: StatFlash | null; award: AwardView | null }) {
  return (
    <div className={`lt-top${award?.flying ? ' is-gaining' : ''}`} role="group" aria-label={t('life.stats', { name: life.given })}>
      {STATS.map(stat => {
        const land = award?.landed[stat.key], d = flash?.d[stat.key];
        return (
          <TopStat
            key={stat.key} stat={stat} k={k} value={Math.max(0, Math.min(100, life.stats[stat.key] - (award?.held[stat.key] ?? 0)))}
            delta={land ? { id: `a${land.id}`, d: land.d } : d ? { id: flash!.id, d } : null} hot={!!award?.hot[stat.key]} land={land}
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
export function Scene({ life, k, enabled, over, flash, award }: { life: LifeVM; k: number; enabled: boolean; over: boolean; flash: StatFlash | null; award: AwardView | null }) {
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
  const household = useSharedCoreView(householdAppearances);
  const members = useMemo<HouseholdMemberView[]>(
    // Семья клином: родители — дальний план, по краям (Household).
    () => (household ?? []).map((p, i) => ({ key: `${i}:${p.look?.id ?? p.role}`, look: p.look, me: p.role === 'me', far: p.role === 'par' })),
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
      <TopStats life={life} k={k} flash={flash} award={award} />
      <Household members={members} badge={<Crystal />} label={homeLabel} fallback={hero} />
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

