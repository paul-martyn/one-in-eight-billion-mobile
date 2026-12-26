// Живой человек во весь рост: дышит, покачивает головой и моргает. Двигаются готовые снимки слоёв (ui/peeps/bake),
// а не части SVG, поэтому телефон ничего не перерисовывает. Пока снимок не готов — тот же рисунок без движения;
// когда человек меняется (возраст, лицо), прежний снимок стоит до готовности нового.
import { useEffect, useState, type CSSProperties } from 'react';
import { BODY_BOX } from '../peeps/peeps';
import { MAX_RES, PAD, SPRITE_H, SPRITE_W, bakeBody, bakedNow, type Baked } from '../peeps/bake';
import { useFrame } from '../frame/Frame';

const FIT: CSSProperties = {
  left: `${(-PAD / BODY_BOX.w) * 100}%`, top: `${(-PAD / BODY_BOX.h) * 100}%`,
  width: `${(SPRITE_W / BODY_BOX.w) * 100}%`, height: `${(SPRITE_H / BODY_BOX.h) * 100}%`,
};

/** Покачивание головы, единиц холста головы (ANIM.headBob генератора). */
const HEAD_BOB = 1.2;

/**
 * svg и scale — из bodyOf, height — высота рамки тела в единицах кадра, zoom — во сколько раз человека ещё увеличат
 * (герой на экране решений). keepSvg оставляет невидимый рисунок: по нему меряют рост (tallOf).
 */
export function LivePerson({ svg, scale, height, zoom = 1, keepSvg = false }: { svg: string; scale: number; height: number; zoom?: number; keepSvg?: boolean }) {
  const { k } = useFrame();
  const px = (height / BODY_BOX.h) * k * zoom * Math.min(3, window.devicePixelRatio || 1);
  // Шаг 0,5: небольшая перестановка семьи не требует новых снимков.
  const res = Math.min(MAX_RES, Math.max(0.5, Math.ceil(px * 2) / 2));
  const [shot, setShot] = useState<Baked | null>(() => bakedNow(svg, res));
  useEffect(() => {
    let live = true;
    void bakeBody(svg, res).then(b => { if (live) setShot(b); });
    return () => { live = false; };
  }, [svg, res]);
  return (
    <>
      {!shot || keepSvg ? <span className={`pa-live__svg${shot ? ' is-hidden' : ''}`} dangerouslySetInnerHTML={{ __html: svg }} /> : null}
      {shot ? (
        <span className="pa-live" style={{ ...FIT, ...shot.vars, '--pa-bob': `${((-HEAD_BOB * scale) / SPRITE_H) * 100}%` } as CSSProperties}>
          {shot.layers.map(l => <img key={l.id} className={`pa-live__${l.id}`} src={l.src} alt="" decoding="sync" draggable={false} />)}
        </span>
      ) : null}
    </>
  );
}
