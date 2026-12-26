// Движения семьи на сцене «Жизни» (выбор 26.12.2026): уехал человек — «Облачко», умер — тихо тает, появился — «Прыжок»,
// повзрослел — «Волна» света. Двигаются готовые снимки: только transform и opacity, в конце лишние элементы убираются.
// Размеры — единицы кадра. Частицы рисуются в отдельном пустом слое fx, которого React не касается.
const SINE = 'cubic-bezier(0.37, 0, 0.63, 1)', OUT = 'cubic-bezier(0, 0, 0.58, 1)', IN = 'cubic-bezier(0.5, 0, 0.75, 0)';

/** Облачко закрыло человека (в этот миг он исчезает) и растаяло. */
export const CLOUD_COVER_MS = 230, CLOUD_MS = 640;
/** Смерть близкого: человек медленно тает. */
export const FADE_MS = 1900;
/** Прыжок: человек коснулся земли; весь прыжок. */
const LAND_MS = 340;
export const HOP_MS = 800;
export const WAVE_MS = 1250;
/** Соседи расходятся и сходятся. */
export const SLIDE_MS = 600;
/** Несколько человек — по очереди, но вся очередь не длиннее QUEUE_MS. */
const STEP_MS = 230, CLOUD_STEP_MS = 140, QUEUE_MS = 700;
export const hopDelay = (i: number, n: number) => i * Math.min(STEP_MS, QUEUE_MS / Math.max(1, n - 1));
export const cloudDelay = (i: number, n: number) => i * Math.min(CLOUD_STEP_MS, QUEUE_MS / Math.max(1, n - 1));

/** Место человека: x — середина, y — земля, tall — видимый рост; начало координат — левый нижний угол fx. */
export type Spot = { x: number; y: number; tall: number };

const CLOUD = '<svg width="100%" height="100%" viewBox="0 0 120 110" style="display:block;overflow:visible"><g fill="#fffaf0" stroke="#7b4b2a" stroke-width="5"><circle cx="30" cy="70" r="24"/><circle cx="90" cy="70" r="24"/><circle cx="36" cy="38" r="24"/><circle cx="84" cy="38" r="24"/><circle cx="60" cy="26" r="22"/><circle cx="60" cy="82" r="24"/></g><g fill="#fffaf0"><circle cx="30" cy="70" r="22"/><circle cx="90" cy="70" r="22"/><circle cx="36" cy="38" r="22"/><circle cx="84" cy="38" r="22"/><circle cx="60" cy="28" r="22"/><circle cx="60" cy="80" r="22"/><circle cx="60" cy="54" r="30"/></g><path d="M24 62q-3 12 6 18M52 20q8-6 17-1M96 60q4 9-2 17" fill="none" stroke="#ecd3a4" stroke-width="5" stroke-linecap="round"/></svg>';
const PUFF = '<svg width="15" height="15" viewBox="0 0 15 15" style="display:block"><circle cx="7.5" cy="7.5" r="6.5" fill="#fffaf0" stroke="#7b4b2a" stroke-width="2"/></svg>';
const DUST = '<svg width="16" height="9" viewBox="0 0 16 9" style="display:block"><ellipse cx="8" cy="4.5" rx="8" ry="4.5" fill="#fff3d6"/></svg>';
const HEART = '<svg width="14" height="13" viewBox="0 0 16 15" style="display:block"><path d="M8 13.6C3.6 10.5 1.2 8.3 1.2 5.2 1.2 3 2.8 1.3 4.8 1.3 6.2 1.3 7.3 2 8 3.1 8.7 2 9.8 1.3 11.2 1.3c2 0 3.6 1.7 3.6 3.9 0 3.1-2.4 5.3-6.8 8.4Z" fill="#ff6f8a" stroke="#5a3418" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const STAR = '<svg width="14" height="14" viewBox="0 0 16 16" style="display:block"><path d="M8 .8C8.7 5.4 10.6 7.3 15.2 8 10.6 8.7 8.7 10.6 8 15.2 7.3 10.6 5.4 8.7.8 8 5.4 7.3 7.3 5.4 8 .8Z" fill="#fff"/></svg>';

const GLOW = '<svg width="8" height="8" viewBox="0 0 8 8" style="display:block"><circle cx="4" cy="4" r="4" fill="#fff" opacity="0.45"/><circle cx="4" cy="4" r="2.2" fill="#fff"/></svg>';

/** Частица живёт одну анимацию и убирает себя; отменённая — тоже. */
function bit(fx: HTMLElement, art: string, css: Partial<CSSStyleDeclaration>, frames: Keyframe[], opts: KeyframeAnimationOptions): void {
  const el = document.createElement('i');
  el.innerHTML = art;
  Object.assign(el.style, { position: 'absolute', display: 'block' }, css);
  fx.append(el);
  const done = () => el.remove();
  el.animate(frames, { fill: 'both', easing: OUT, ...opts }).finished.then(done, done);
}

export function playCloud(fx: HTMLElement, at: Spot, delay: number): void {
  const h = at.tall + 20, w = h * 1.02, mid = 'translateX(-50%)';
  bit(fx, CLOUD, { left: `${at.x}px`, bottom: `${at.y - 12}px`, width: `${w}px`, height: `${h}px`, transformOrigin: '50% 60%' }, [
    { transform: `${mid} scale(0.2)`, opacity: 0 }, { transform: `${mid} scale(0.8)`, opacity: 1, offset: 0.1 },
    { transform: `${mid} scale(1.06)`, opacity: 1, offset: 0.32 }, { transform: `${mid} scale(1)`, opacity: 1, offset: 0.45 },
    { transform: `${mid} translateY(-6px) scale(1.16)`, opacity: 0 },
  ], { duration: CLOUD_MS, delay, easing: 'linear' });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5, x = Math.cos(a) * w, y = Math.sin(a) * h;
    bit(fx, PUFF, { left: `${at.x}px`, bottom: `${at.y + h * 0.42}px` }, [
      { transform: 'translate(-50%, 50%) scale(0.4)', opacity: 0 }, { opacity: 1, offset: 0.12 },
      { transform: `translate(calc(-50% + ${x * 0.62}px), calc(50% + ${y * 0.5}px)) scale(1)`, opacity: 1, offset: 0.5 },
      { transform: `translate(calc(-50% + ${x * 0.74}px), calc(50% + ${y * 0.6 - 8}px)) scale(0.2)`, opacity: 0 },
    ], { duration: 620, delay: delay + CLOUD_COVER_MS });
  }
}

/** Умер близкий: без облачка и пружин. Фигура медленно тает и чуть поднимается, над ней гаснут несколько огоньков. */
export function playFade(fx: HTMLElement, whole: HTMLElement, figure: HTMLElement, at: Spot): void {
  const timing: KeyframeAnimationOptions = { duration: FADE_MS, easing: SINE, fill: 'forwards' };
  whole.animate([{ opacity: 1 }, { opacity: 0 }], timing);
  figure.animate([{ transform: 'none' }, { transform: 'translateY(-14px)' }], timing);
  for (let i = 0; i < 4; i++) {
    bit(fx, GLOW, { left: `${at.x + (i - 1.5) * at.tall * 0.2 - 4}px`, bottom: `${at.y + at.tall * (0.4 + 0.15 * ((i * 3) % 4))}px` }, [
      { transform: 'none', opacity: 0 }, { opacity: 0.9, offset: 0.35 }, { transform: 'translateY(-34px)', opacity: 0 },
    ], { duration: FADE_MS * 0.8, delay: FADE_MS * 0.05 * i, easing: SINE });
  }
}

function hearts(fx: HTMLElement, at: Spot, delay: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.5, x = Math.sin(a), y = -Math.cos(a) * 30, turn = a * 20;
    bit(fx, HEART, { left: `${at.x}px`, bottom: `${at.y + at.tall * 0.75}px` }, [
      { transform: 'translate(-50%, 50%) scale(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${x * 34}px), ${y}px) scale(1) rotate(${turn}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(calc(-50% + ${x * 42}px), ${y - 18}px) scale(0.7) rotate(${turn}deg)`, opacity: 0 },
    ], { duration: 1000, delay: delay + i * 40 });
  }
}

/** Человек появляется: прыгает на своё место сверху. figure — фигура без тени, whole — вместе с тенью. */
export function playHop(fx: HTMLElement, whole: HTMLElement, figure: HTMLElement, at: Spot, baby: boolean, delay: number): void {
  whole.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay, fill: 'backwards' });
  figure.animate([
    { transform: 'translateY(-64px) scale(0.9, 1.1)', easing: IN }, { transform: 'none', offset: LAND_MS / HOP_MS, easing: OUT },
    { transform: 'scale(1.16, 0.82)', offset: 0.52, easing: OUT }, { transform: 'translateY(-9px) scale(0.97, 1.05)', offset: 0.7, easing: IN },
    { transform: 'scale(1.06, 0.95)', offset: 0.86 }, { transform: 'none' },
  ], { duration: HOP_MS, delay, fill: 'backwards' });
  for (const s of [-1, 1]) {
    bit(fx, DUST, { left: `${at.x + s * at.tall * 0.16 - 8}px`, bottom: `${at.y - 2}px` }, [
      { transform: 'scale(0.3)', opacity: 0 }, { transform: `translate(${s * 7}px, -2px) scale(1)`, opacity: 0.9, offset: 0.3 },
      { transform: `translate(${s * 18}px, -6px) scale(0.5)`, opacity: 0 },
    ], { duration: 460, delay: delay + LAND_MS });
  }
  if (baby) hearts(fx, at, delay + LAND_MS + 40);
}

/**
 * Полоса света идёт слева направо: слева от неё уже новая семья, справа ещё прежняя. Каждая семья — в своём окне с
 * обрезкой; окно едет, а люди внутри стоят на месте.
 */
export function playWave(fx: HTMLElement, from: HTMLElement, to: HTMLElement, scene: { left: number; width: number; bottom: number; height: number }): void {
  const timing: KeyframeAnimationOptions = { duration: WAVE_MS, easing: SINE, fill: 'both' };
  const run = (el: Element | null, a: string, b: string) => el?.animate([{ transform: `translateX(${a})` }, { transform: `translateX(${b})` }], timing);
  const w = scene.width;
  run(from, '0px', `${w}px`);
  run(from.firstElementChild, '0px', `${-w}px`);
  const ends = [run(to, `${-w}px`, '0px'), run(to.firstElementChild, `${w}px`, '0px')];
  // Последний кадр совпадает с покоем: анимация снимается, чтобы не держать лишний слой.
  for (const a of ends) a?.finished.then(() => a.cancel(), () => {});
  bit(fx, '', {
    left: `${scene.left - 45}px`, width: '90px', bottom: `${scene.bottom}px`, height: `${scene.height}px`,
    background: 'linear-gradient(90deg, #fff0, #fffbe9e6 45%, #fff 50%, #fffbe9e6 55%, #fff0)',
  }, [{ transform: 'none', opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.86 }, { transform: `translateX(${w}px)`, opacity: 0 }], timing);
}

/** Повзрослевший человек пружинит, когда до него дошла волна; share — его место по ширине сцены, 0–1. */
export function playAged(fx: HTMLElement, figure: HTMLElement, at: Spot, share: number): void {
  // Когда волна (синус) проходит долю ширины share.
  const delay = (Math.acos(1 - 2 * Math.min(1, Math.max(0, share))) / Math.PI) * WAVE_MS;
  figure.animate([{ transform: 'none' }, { transform: 'scale(1.05, 0.95)', offset: 0.3 }, { transform: 'scale(0.98, 1.04)', offset: 0.65 }, { transform: 'none' }], { duration: 480, delay, easing: OUT });
  for (let i = 0; i < 4; i++) {
    bit(fx, STAR, { left: `${at.x + (i - 1.5) * at.tall * 0.22 - 7}px`, bottom: `${at.y + at.tall * (0.35 + 0.2 * ((i * 7) % 4))}px` }, [
      { transform: 'scale(0) rotate(0deg)', opacity: 1 }, { transform: 'translateY(-8px) scale(1) rotate(40deg)', opacity: 1, offset: 0.4 },
      { transform: 'translateY(-20px) scale(0) rotate(90deg)', opacity: 0 },
    ], { duration: 760, delay: delay + i * 55 });
  }
}

/** Соседи плавно переходят на новые места: dx, dy — откуда, scale — прежний размер относительно нового. */
export function playSlide(el: HTMLElement, dx: number, dy: number, scale: number): void {
  el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }], { duration: SLIDE_MS, easing: SINE });
}
