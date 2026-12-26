// Живой человек во весь рост: дышит, покачивает головой и моргает. Двигаются готовые снимки слоёв (ui/peeps/bake),
// а не части SVG, поэтому телефон ничего не перерисовывает. Пока первый снимок не готов, места пусто: SVG браузер
// рисует по слоям, и сначала был бы виден один контур. Когда человек меняется (возраст, лицо), прежний снимок стоит до
// готовности нового. SVG виден, только если снимок сделать не удалось.
import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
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
 * Разрешение снимка: height — высота рамки тела в единицах кадра, k — масштаб кадра. Шаг 0,5: небольшая перестановка
 * семьи не требует новых снимков.
 */
export function bodyRes(height: number, k: number, zoom = 1): number {
  const px = (height / BODY_BOX.h) * k * zoom * Math.min(3, window.devicePixelRatio || 1);
  return Math.min(MAX_RES, Math.max(0.5, Math.ceil(px * 2) / 2));
}

/**
 * svg и scale — из bodyOf, height — высота рамки тела в единицах кадра, zoom — во сколько раз человека ещё увеличат
 * (герой на экране решений). keepSvg оставляет невидимый рисунок: по нему меряют рост (tallOf).
 * onShown — человека уже видно (Household показывает всю семью сразу).
 */
export function LivePerson({ svg, scale, height, zoom = 1, keepSvg = false, onShown }: { svg: string; scale: number; height: number; zoom?: number; keepSvg?: boolean; onShown?: () => void }) {
  const { k } = useFrame();
  const res = bodyRes(height, k, zoom);
  const [shot, setShot] = useState<Baked | null>(() => bakedNow(svg, res));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    void bakeBody(svg, res).then(b => { if (live) { setShot(b); setFailed(!b); } });
    return () => { live = false; };
  }, [svg, res]);
  const seen = !!shot || failed;
  useLayoutEffect(() => { if (seen) onShown?.(); }, [seen, onShown]);
  return (
    <>
      {failed || keepSvg ? <span className={`pa-live__svg${failed ? '' : ' is-hidden'}`} dangerouslySetInnerHTML={{ __html: svg }} /> : null}
      {shot ? (
        <span className="pa-live" style={{ ...FIT, ...shot.vars, '--pa-bob': `${((-HEAD_BOB * scale) / SPRITE_H) * 100}%` } as CSSProperties}>
          {shot.layers.map(l => <img key={l.id} className={`pa-live__${l.id}`} src={l.src} alt="" decoding="sync" draggable={false} />)}
        </span>
      ) : null}
    </>
  );
}
