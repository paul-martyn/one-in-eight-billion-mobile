// Снимки людей для сцен с айдлом (дыхание, покачивание головы, моргание).
//
// Рисунок генератора — десятки слоёв с масками. Если анимировать части внутри SVG, браузер телефона пересобирает
// их в каждом кадре: это главный нагрев экрана «Жизнь» (замер 25.12.2026). Поэтому человек один раз рисуется в
// несколько неподвижных слоёв, а двигаются уже готовые слои — только transform и opacity.
//
// Детали и правила генератора не меняются: слои снимаются с готовой разметки человека (bodyOf) прямо на устройстве.
// Новые детали коллекции попадают сюда сами. От разметки нужны только группы ppCss: последняя группа — голова с лицом
// и передними волосами, .pp-eyes — глаза, первая .pp-up (если есть) — задние волосы.
import { whenStill } from '../../app/pace';
import { BODY_BOX } from './peeps';

/** Поля вокруг рамки тела, единиц генератора: пышные причёски и обводка выходят за рамку. */
export const PAD = 12;
export const SPRITE_W = BODY_BOX.w + PAD * 2;
export const SPRITE_H = BODY_BOX.h + PAD * 2;
/** Родное разрешение растровых деталей, px на единицу: крупнее рисовать незачем. */
export const MAX_RES = 738 / 151;
/** Высота глаз в единицах холста головы (ANIM.eyeY генератора) и сжатие закрытых глаз (pp-blink). */
const EYE_Y = 82, EYE_SHUT = 0.08;

/** head и shut — голова с открытыми и закрытыми глазами; back — задние волосы (движутся с головой). */
export type LayerId = 'back' | 'body' | 'head' | 'shut';
export type Baked = {
  res: number;
  /** Картинки, а не canvas: живой canvas браузер заново передаёт видеочипу в каждом кадре. */
  layers: { id: LayerId; src: string }[];
  /** Замедление, сдвиг фазы и период моргания из ppWrap генератора. */
  vars: Record<string, string>;
};

const NS = 'http://www.w3.org/2000/svg';
const wait = (ms: number) => new Promise<void>(ok => { setTimeout(ok, ms); });
const refs = (text: string) => [...text.matchAll(/url\(["']?#([^)"']+)["']?\)/g)].map(m => m[1]!);

function parse(svg: string): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = svg;
  return t.content.firstElementChild as SVGSVGElement;
}

/** Маски, на которые ссылается разметка, вместе с вложенными; null — маска добора контура ещё считается. */
function defsFor(svg: string): Element[] | null {
  const seen = new Set<string>(), out: Element[] = [];
  const queue = refs(svg);
  while (queue.length) {
    const id = queue.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const el = document.getElementById(id);
    if (!el || el.tagName.toLowerCase() !== 'mask') continue; // clipPath одежды лежат в самой разметке
    if ([...el.querySelectorAll('image')].some(im => !im.getAttribute('href'))) return null;
    out.push(el);
    queue.push(...refs(el.innerHTML));
  }
  return out;
}

/** Разметка одного слоя: лишние части убраны, рамка с полями. null — такого слоя у человека нет. */
function layerSvg(svg: string, id: LayerId): SVGSVGElement | null {
  const root = parse(svg);
  const pp = root.querySelector('.pp');
  const parts = pp ? [...pp.children] : [];
  if (parts.length < 2) return null;
  const head = parts[parts.length - 1]!;
  const back = parts[0]!.querySelector(':scope > .pp-head') ? parts[0]! : null;
  if (id === 'back' && !back?.querySelector('.pp-head')?.children.length) return null;
  const keep = id === 'back' ? [back] : id === 'body' ? parts.filter(p => p !== head && p !== back) : [head];
  for (const p of parts) if (!keep.includes(p)) p.remove();
  if (id === 'shut') {
    const eyes = head.querySelector('.pp-eyes');
    if (!eyes) return null;
    eyes.setAttribute('transform', `translate(0 ${EYE_Y}) scale(1 ${EYE_SHUT}) translate(0 ${-EYE_Y})`);
  }
  root.setAttribute('viewBox', `${-6 - PAD} ${-14 - PAD} ${SPRITE_W} ${SPRITE_H}`);
  return root;
}

async function toImage(root: SVGSVGElement, w: number, h: number): Promise<HTMLImageElement> {
  root.setAttribute('xmlns', NS);
  root.setAttribute('width', String(w));
  root.setAttribute('height', String(h));
  const used = defsFor(root.innerHTML);
  const defs = document.createElementNS(NS, 'defs');
  for (const d of used ?? []) defs.append(d.cloneNode(true));
  root.prepend(defs);
  const im = new Image();
  im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`;
  await im.decode();
  return im;
}

const PROBE = 48;
/** Уменьшенный отпечаток рисунка: по нему видно, догрузились ли картинки внутри SVG. */
function print(im: HTMLImageElement): Uint8ClampedArray {
  const cv = document.createElement('canvas');
  cv.width = cv.height = PROBE;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0, PROBE, PROBE);
  return g.getImageData(0, 0, PROBE, PROBE).data;
}
const inked = (d: Uint8ClampedArray) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]! > 200) n++; return n; };
const equal = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.every((v, i) => v === b[i]);

/**
 * Safari отдаёт SVG-картинку готовой раньше, чем раскодированы картинки в её масках, и первый рисунок бывает
 * неполным. Поэтому слой берётся, когда он непустой и два отпечатка подряд совпали.
 */
async function snap(root: SVGSVGElement, w: number, h: number): Promise<string | null> {
  const im = await toImage(root, w, h);
  let last = print(im);
  for (let i = 0; ; i++) {
    await wait(i ? 60 : 16);
    const now = print(im);
    if (inked(now) > 0 && equal(last, now)) break;
    if (i >= 20) return null;
    last = now;
  }
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  cv.getContext('2d')!.drawImage(im, 0, 0, w, h);
  const blob = await new Promise<Blob | null>(ok => { cv.toBlob(ok, 'image/png'); });
  cv.width = cv.height = 0; // память canvas Safari отдаёт не сразу
  if (!blob) return null;
  const src = await new Promise<string>((ok, no) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result));
    fr.onerror = () => no(fr.error);
    fr.readAsDataURL(blob);
  });
  const ready = new Image();
  ready.src = src;
  await ready.decode();
  return src;
}

/** Маски добора контура генератор считает в фоне (доли секунды): дождаться всех, что нужны рисунку. */
async function masksReady(svg: string): Promise<boolean> {
  for (let i = 0; defsFor(svg) === null; i++) {
    if (i >= 200) return false;
    await wait(25);
  }
  return true;
}

async function bake(svg: string, res: number): Promise<Baked | null> {
  if (!await masksReady(svg)) return null;
  // Слои снимаются вместе: почти всё время — ожидание браузера, пока он раскодирует детали.
  const made = await Promise.all((['back', 'body', 'head', 'shut'] as const).map(async id => {
    const root = layerSvg(svg, id);
    return { id, has: !!root, src: root ? await snap(root, Math.round(SPRITE_W * res), Math.round(SPRITE_H * res)) : null };
  }));
  if (made.some(l => (l.has ? !l.src : l.id === 'body' || l.id === 'head'))) return null;
  const layers = made.filter(l => l.src).map(({ id, src }) => ({ id, src: src! }));
  const style = parse(svg).querySelector<SVGGElement>('.pp')?.style;
  const vars = Object.fromEntries(['--pp-k', '--pp-d', '--pp-b'].map(k => [k, style?.getPropertyValue(k) ?? '']).filter(([, v]) => v));
  return { res, layers, vars };
}

/** Портрет одной картинкой: меньшая сторона рамки — side пикселей. */
async function bakePortrait(svg: string, side: number): Promise<string | null> {
  if (!await masksReady(svg)) return null;
  const root = parse(svg);
  const [, , w = 1, h = 1] = (root.getAttribute('viewBox') ?? '').split(' ').map(Number);
  const k = side / Math.min(w, h);
  return snap(root, Math.round(w * k), Math.round(h * k));
}

// ------------------------------------------------------------ очередь и кэш

/**
 * Снимки делаются по одному, чтобы не задерживать кадры. Сначала — те, что уже нужны на экране, потом — запас
 * (idle): между снимками запаса остаётся пауза.
 */
type Job = { key: string; idle: boolean; run: () => Promise<void> };
const jobs: Job[] = [];
let busy = false;
async function pump(): Promise<void> {
  if (busy) return;
  busy = true;
  while (jobs.length) {
    // Снимок занимает основной поток на десятки миллисекунд: пока планета летит или крутится, он ждёт.
    await whenStill();
    const at = Math.max(0, jobs.findIndex(j => !j.idle));
    const job = jobs.splice(at, 1)[0]!;
    await job.run();
    await wait(job.idle ? IDLE_GAP : 0);
  }
  busy = false;
}
const IDLE_GAP = 40;

/** Кэш снимков одного вида: size — разрешение; снимок крупнее нужного подходит, мельче — нет. */
function store<T>(name: string, limit: number, make: (svg: string, size: number) => Promise<T | null>) {
  const cache = new Map<string, { size: number; shot: T }>();
  const pending = new Map<string, Promise<T | null>>();
  const now = (svg: string, size: number): T | null => {
    const key = keyOf(svg), hit = cache.get(key);
    if (!hit || hit.size < size) return null;
    cache.delete(key);
    cache.set(key, hit); // последним пользовались — последним и уйдёт
    return hit.shot;
  };
  const get = (svg: string, size: number, idle = false): Promise<T | null> => {
    const hit = now(svg, size);
    if (hit) return Promise.resolve(hit);
    const key = keyOf(svg), id = `${name}|${size}|${key}`;
    const going = pending.get(id);
    if (going) {
      // Запас понадобился на экране раньше, чем до него дошла очередь.
      if (!idle) for (const j of jobs) if (j.key === id) j.idle = false;
      return going;
    }
    const p = new Promise<T | null>(ok => {
      jobs.push({ key: id, idle, run: async () => {
        const shot = now(svg, size) ?? await make(svg, size).catch(() => null);
        pending.delete(id);
        if (shot && !now(svg, size)) {
          cache.set(key, { size, shot });
          for (const k of cache.keys()) { if (cache.size <= limit) break; cache.delete(k); }
        }
        ok(shot);
      } });
    });
    pending.set(id, p);
    void pump();
    return p;
  };
  return { now, get };
}
/** Рисунок без номеров: одежда получает номера clipPath при каждой отрисовке, для сравнения рисунков они не важны. */
export const keyOf = (svg: string) => svg.replace(/\bbody\d+\b/g, 'body');

const bodies = store<Baked>('body', 40, bake);
const portraits = store<string>('portrait', 80, bakePortrait);

/** Готовый снимок не мельче res или null. */
export const bakedNow = bodies.now;
/** Снять слои человека. null — не вышло, остаётся SVG. idle — впрок: после всего, что уже нужно на экране. */
export const bakeBody = bodies.get;
/** Готовый портрет (data URL) не мельче side пикселей или null. */
export const portraitNow = portraits.now;
/** Снять портрет одной картинкой. null — не вышло, остаётся SVG. */
export const portraitShot = portraits.get;
