// Планета (GlobeLive холста): два холста (тело планеты на видеочипе, поверх — вспышки, лица и касания) и карточка страны. Вся логика — в
// planetCore.js (без React): проекция, точки суши, вспышки рождений и смертей,
// выбор страны, бросок и нырок. Обёртка даёт ей холст, касания и перерисовку
// карточки. Случайность планеты декоративная и игровой RNG не расходует.
import { useEffect, useReducer, useRef } from 'react';
import { PlanetCore, type PlanetProps } from './planetCore.js';
import { BabyGlyph, SkullGlyph } from './glyphs';
import { BangSticker } from '../BangSticker';
import './planet.css';

export type PlanetLabels = {
  /** Подпись холста для экранных читалок. */
  planet: string;
  /** «в день» в карточке страны. */
  perDay: string;
  /** Кнопка «!» карточки. */
  open: string;
};

export function Planet({ labels, canOpen = true, ...props }: PlanetProps & { labels: PlanetLabels; canOpen?: boolean }) {
  const ref = useRef<PlanetCore | null>(null);
  if (!ref.current) ref.current = new PlanetCore();
  const core = ref.current;
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const prev = useRef(props);
  core.props = props;

  useEffect(() => {
    core.onChange = redraw;
    core.componentDidMount();
    return () => { core.onChange = null; core.componentWillUnmount(); };
  }, [core]);
  // Смена места, режима или команды: планета сама решает, что анимировать.
  useEffect(() => {
    const before = prev.current;
    prev.current = props;
    if (before !== props) core.componentDidUpdate(before);
  });

  const v = core.renderVals();
  return (
    <div className="planet" style={{ width: v.w, height: v.h }}>
      <canvas ref={v.setGL} className="planet__body" aria-hidden="true" style={{ width: v.w, height: v.h }} />
      <canvas
        ref={v.setCanvas}
        className="planet__canvas"
        role="img"
        aria-label={labels.planet}
        onPointerDown={v.down}
        onPointerMove={v.move}
        onPointerUp={v.up}
        onPointerCancel={v.cancel}
        style={{ width: v.w, height: v.h }}
      />
      {v.tip.on && (
        <div ref={v.setTip} className="planet-tip" role="dialog" aria-label={v.tip.name}>
          <svg className="planet-tip__shape" width="176" height="72" viewBox="0 0 176 72" aria-hidden="true">
            <path ref={v.setTipPath} d={v.tip.d} fill="var(--color-act-thought)" stroke="var(--color-act-line)" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          <div className="planet-tip__body">
            <p className="planet-tip__name" style={{ fontSize: v.tip.size }}>{v.tip.name}</p>
            <p className="planet-tip__nums">
              <span className="planet-tip__num planet-tip__num--born"><BabyGlyph size={18} />{v.tip.born}</span>
              <span className="planet-tip__num planet-tip__num--died"><SkullGlyph size={18} />{v.tip.died}</span>
              <span className="planet-tip__unit">{labels.perDay}</span>
            </p>
          </div>
          {canOpen && (
            <button type="button" className="planet-tip__bang" aria-label={labels.open} onClick={v.tip.dive}><BangSticker width={21} /></button>
          )}
        </div>
      )}
    </div>
  );
}
