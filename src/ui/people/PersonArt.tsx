// Люди из генератора персонажей Peepulation (src/ui/peeps): портрет «по грудь» и фигура во весь рост.
// Пока человек не готов, место под него пустое, потом он мягко проявляется целиком. fallback вызывающего (инициал в
// круге) — только если человека нет в данных или детали генератора не загрузились. Запас снимков делает warm.ts.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { PersonLook } from '../../adapters/vm/appearance';
import { portraitNow, portraitShot } from '../peeps/bake';
import { bodyOf, loadPeeps, peepBand, peepsStatus, portraitOf, subscribePeeps, type Face, type Frame } from '../peeps/peeps';
import { useFrame } from '../frame/Frame';
import { LivePerson } from './LivePerson';
import './people.css';

/** Загрузка деталей генератора; первый вызов запускает её. */
export function usePeepsStatus() {
  const status = useSyncExternalStore(subscribePeeps, peepsStatus, peepsStatus);
  useEffect(() => { loadPeeps(); }, []);
  return status;
}
/** true — детали генератора загружены. */
export const usePeepsReady = () => usePeepsStatus() === 'ready';

/** Размеры портретов, px: близкие размеры делят один снимок. */
const SIDES = [128, 256, 512];
export const portraitSide = (css: number, k: number) => {
  const px = css * k * Math.min(3, window.devicePixelRatio || 1);
  return SIDES.find(s => s >= px) ?? SIDES[SIDES.length - 1]!;
};
/** Последний показанный портрет человека в этой возрастной группе: стоит, пока готовится новый (год прошёл — лицо то же). */
const lastShown = new Map<string, string>();

/**
 * Портрет «по грудь» (рамка генератора), заполняет квадрат: без size — родителя, рамку (круг, скругление) задаёт
 * вызывающий. face="dead" — лицо после смерти (спокойное или крестики — по счастью в момент смерти).
 * frame: 'bust' (по умолчанию) — «по грудь»; 'square' / 'circle' — человек целиком внутри рамки такой формы.
 */
export function PersonPortrait({ look, size, fallback = null, className = '', face = 'alive', frame = 'bust' }: { look: PersonLook | null | undefined; size?: number; fallback?: ReactNode; className?: string; face?: Face; frame?: Frame }) {
  const status = usePeepsStatus();
  if (!look || status === 'error') return <>{fallback}</>;
  const box = `pa-portrait ${size == null ? 'pa-fill' : ''} ${className}`;
  const style = size == null ? undefined : { width: size, height: size };
  if (status !== 'ready') return <span className={box} style={style} aria-hidden="true" />;
  const who = `${frame}|${face}|${look.id}#${look.seed}|${peepBand(look.years)}`;
  return <Portrait key={who} who={who} svg={portraitOf(look, face, frame)} size={size} frame={frame} className={box} style={style} />;
}

function Portrait({ who, svg, size, frame, className, style }: { who: string; svg: string; size?: number; frame: Frame; className: string; style?: { width: number; height: number } }) {
  const { k } = useFrame();
  const ref = useRef<HTMLSpanElement | null>(null);
  const [side, setSide] = useState(size == null ? 0 : portraitSide(size, k));
  const [shot, setShot] = useState<{ svg: string; src: string | null } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) setSide(portraitSide(size ?? (Math.max(el.clientWidth, el.clientHeight) || SPARE), k));
  }, [size, k]);
  useEffect(() => {
    if (!side) return;
    let live = true;
    void portraitShot(svg, side).then(src => { if (live) setShot({ svg, src }); });
    return () => { live = false; };
  }, [svg, side]);
  const src = portraitNow(svg, side) ?? shot?.src ?? lastShown.get(who) ?? null;
  const [late] = useState(!src);
  useEffect(() => {
    if (!src) return;
    if (lastShown.size > 200) lastShown.clear();
    lastShown.set(who, src);
  }, [who, src]);
  // Снимок не вышел — рисунок показывает сам браузер, как раньше.
  if (!src && shot && !shot.src) return <span ref={ref} className={className} style={style} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
  return (
    <span ref={ref} className={className} style={style} aria-hidden="true">
      {src ? <img className={`pa-shot${frame === 'bust' ? ' is-bust' : ''}${late ? ' is-late' : ''}`} src={src} alt="" decoding="sync" draggable={false} /> : null}
    </span>
  );
}
/** Если место под портрет ещё не разложено, CSS px. */
const SPARE = 72;

/**
 * Человек во весь рост, ноги на нижнем крае. height — высота рамки тела генератора (157 × 182 единицы) в CSS px:
 * все в одном масштабе, ребёнок ниже взрослого. Дышит и моргает внутри контейнера с классом .is-alive.
 */
export function PersonFigure({ look, height, fallback = null, className = '', face = 'alive' }: { look: PersonLook | null | undefined; height: number; fallback?: ReactNode; className?: string; face?: Face }) {
  const status = usePeepsStatus();
  if (!look || status === 'error') return <>{fallback}</>;
  if (status !== 'ready') return null;
  const body = bodyOf(look, face);
  return (
    <span className={`pa-figure ${face === 'dead' ? 'is-still' : ''} ${className}`} style={{ width: (height * 157) / 182, height }} aria-hidden="true">
      <LivePerson svg={body.svg} scale={body.scale} height={height} keepSvg />
    </span>
  );
}
