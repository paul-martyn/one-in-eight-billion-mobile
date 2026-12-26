// Снимки людей для сцен с айдлом (дыхание, покачивание головы, моргание).
//
// Рисунок генератора — десятки слоёв с масками. Если анимировать части внутри SVG, браузер телефона пересобирает
// их в каждом кадре: это главный нагрев экрана «Жизнь» (замер 25.12.2026). Поэтому человек один раз рисуется в
// несколько неподвижных слоёв, а двигаются уже готовые слои — только transform и opacity.
//
// Детали и правила генератора не меняются: слои снимаются с готовой разметки человека (bodyOf) прямо на устройстве.
// Новые детали коллекции попадают сюда сами. От разметки нужны только группы ppCss: последняя группа — голова с лицом
// и передними волосами, .pp-eyes — глаза, первая .pp-up (если есть) — задние волосы.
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
async function drawLayer(root: SVGSVGElement, res: number): Promise<string | null> {
  const w = Math.round(SPRITE_W * res), h = Math.round(SPRITE_H * res);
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

async function bake(svg: string, res: number): Promise<Baked | null> {
  // Маски добора контура генератор считает в фоне (доли секунды).
  for (let i = 0; defsFor(svg) === null; i++) {
    if (i >= 100) return null;
    await wait(50);
  }
  const layers: Baked['layers'] = [];
  for (const id of ['back', 'body', 'head', 'shut'] as const) {
    const root = layerSvg(svg, id);
    if (!root) {
      if (id === 'body' || id === 'head') return null;
      continue;
    }
    const src = await drawLayer(root, res);
    if (!src) return null;
    layers.push({ id, src });
  }
  const style = parse(svg).querySelector<SVGGElement>('.pp')?.style;
  const vars = Object.fromEntries(['--pp-k', '--pp-d', '--pp-b'].map(k => [k, style?.getPropertyValue(k) ?? '']).filter(([, v]) => v));
  return { res, layers, vars };
}

// ------------------------------------------------------------ очередь и кэш

/** Одежда получает номера clipPath при каждой отрисовке — для сравнения рисунков они не важны. */
const keyOf = (svg: string) => svg.replace(/\bbody\d+\b/g, 'body');
const LIMIT = 40;
const cache = new Map<string, Baked>();
const pending = new Map<string, Promise<Baked | null>>();
let queue: Promise<unknown> = Promise.resolve();

/** Готовый снимок не мельче res или null. */
export function bakedNow(svg: string, res: number): Baked | null {
  const key = keyOf(svg), hit = cache.get(key);
  if (!hit || hit.res < res) return null;
  cache.delete(key);
  cache.set(key, hit); // последним пользовались — последним и уйдёт
  return hit;
}

/** Снять слои человека; снимки делаются по одному, чтобы не задерживать кадры. null — не вышло, остаётся SVG. */
export function bakeBody(svg: string, res: number): Promise<Baked | null> {
  const hit = bakedNow(svg, res);
  if (hit) return Promise.resolve(hit);
  const key = keyOf(svg), job = `${key}@${res}`;
  let p = pending.get(job);
  if (!p) {
    p = queue.then(() => bakedNow(svg, res) ?? bake(svg, res)).catch(() => null).then(b => {
      pending.delete(job);
      if (b) {
        cache.delete(key);
        cache.set(key, b);
        for (const k of cache.keys()) { if (cache.size <= LIMIT) break; cache.delete(k); }
      }
      return b;
    });
    pending.set(job, p);
    queue = p;
  }
  return p;
}
