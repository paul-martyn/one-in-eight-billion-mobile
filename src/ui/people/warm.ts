// Запас графики: люди и мелкие картинки готовятся заранее, чтобы экран открывался уже с ними.
//
// Снимок человека (ui/peeps/bake) занимает доли секунды, а детали генератора ещё нужно скачать. Поэтому детали
// грузятся с запуска игры, а люди следующего экрана снимаются, как только core их назвал: семья для свидетельства —
// пока крутится планета, сцена «Жизни» — пока игрок читает свидетельство, вкладка People — после открытия «Жизни».
// Здесь только чтение данных (adapter.view) и рисование; игра о запасе не знает.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { whenStill } from '../../app/pace';
import type { GameAdapter, Snapshot } from '../../adapters/gameAdapter';
import { companionAppearances, familyAppearances, householdAppearances, peopleAppearances, playerAppearance, type PersonLook } from '../../adapters/vm/appearance';
import { useAdapter, useSnapshot } from '../../adapters/useGame';
import { bakeBody, portraitShot } from '../peeps/bake';
import { bodyOf, loadPeeps, portraitOf, type Face, type Frame } from '../peeps/peeps';
import { householdRes } from './Household';
import { portraitSide, usePeepsStatus } from './PersonArt';

/** Размеры портретов на экранах, единицы кадра: малыш на рождении; родители и фото; строки списков. */
const BABY = 160, PHOTO = 84, ROW = 56;

type Draw = Promise<unknown>;
/** Очередь: каждый следующий — когда готов прежний, планета не летит и браузер успел показать пару кадров. */
let line: Draw = Promise.resolve();
/** Растёт с каждой новой жизнью: люди прежней (переброс) уже не нужны, их очередь пропускается. */
let round = 0;
function inTurn(draw: () => Draw): Draw {
  const mine = round;
  line = line.then(async () => {
    if (mine !== round) return;
    await new Promise(ok => setTimeout(ok, 34));
    await whenStill();
    if (mine === round) await draw();
  }).catch(() => undefined);
  return line;
}
const portraitFor = (k: number) => (look: PersonLook | null | undefined, css: number, frame: Frame, idle = false, face: Face = 'alive'): Draw[] =>
  (look ? [portraitShot(portraitOf(look, face, frame), portraitSide(css, k), idle)] : []);
function plan(adapter: GameAdapter, phase: Snapshot['lifePhase'], k: number): Draw[] {
  const portrait = portraitFor(k);
  if (phase === 'birth') {
    const fam = adapter.view(familyAppearances);
    if (!fam) return [];
    round++;
    // По одному человеку: рисунок каждого — это работа на десятки миллисекунд, а под экраном крутится планета.
    const parents = [fam.mother?.look, fam.father?.look];
    const one = (look: PersonLook | null | undefined, css: number, frame: Frame) => inTurn(() => Promise.all(portrait(look, css, frame)));
    const need = [
      ...parents.map(l => one(l, PHOTO, 'circle')),
      one(fam.me.look, BABY, 'circle'), one(fam.me.look, PHOTO, 'square'),
      ...parents.map(l => one(l, PHOTO, 'square')), ...fam.siblings.slice(0, 2).map(l => one(l, PHOTO, 'square')),
    ];
    for (const p of adapter.view(householdAppearances) ?? []) {
      if (p.look) void inTurn(() => bakeBody(bodyOf(p.look!).svg, householdRes(p.role === 'me', k), true));
    }
    return need;
  }
  if (phase === 'life') {
    const need = (adapter.view(householdAppearances) ?? []).flatMap(p => (p.look ? [bakeBody(bodyOf(p.look).svg, householdRes(p.role === 'me', k))] : []));
    for (const l of Object.values(adapter.view(peopleAppearances) ?? {})) portrait(l, ROW, 'bust', true);
    return need;
  }
  if (phase === 'dead') {
    const me = adapter.view(playerAppearance);
    return [...portrait(me, ROW, 'bust', false, 'dead'), ...portrait(me, PHOTO, 'bust')];
  }
  return [];
}

/** Для какой жизни и фазы запас готов: «номер жизни:фаза». */
let done = '';
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const stageOf = (s: Snapshot) => `${s.lifeSeq}:${s.lifePhase}`;

/** Готовит людей к следующему экрану; стоит один раз на всё приложение (FlowHost). */
export function useWarmPeople(k: number): void {
  const adapter = useAdapter();
  const snap = useSnapshot();
  const peeps = usePeepsStatus();
  const stage = stageOf(snap);
  useEffect(() => {
    if (snap.status !== 'ready' || (peeps !== 'ready' && peeps !== 'error')) return;
    let live = true;
    // Уже сам рисунок человека заказывает генератору маски контура, а это десятки миллисекунд на каждую: пока планета
    // летит к следующему экрану или крутится, запас ждёт.
    void whenStill().then(() => Promise.all(live && peeps === 'ready' ? plan(adapter, snap.lifePhase, k) : [])).then(() => { if (live) { done = stage; listeners.forEach(l => l()); } });
    return () => { live = false; };
    // Фаза и номер жизни входят в stage; каждый год заново запас не делается.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, snap.status, stage, peeps, k]);
  // Четыре жизни, начатые в ту же секунду, досчитываются позже рождения.
  const comps = snap.lifePhase === 'birth' && snap.companionsReady && peeps === 'ready';
  useEffect(() => {
    if (!comps) return;
    let live = true;
    void whenStill().then(() => { if (live) for (const l of adapter.view(companionAppearances) ?? []) portraitFor(k)(l, ROW, 'circle', true); });
    return () => { live = false; };
  }, [adapter, comps, snap.lifeSeq, k]);
}

/**
 * true — люди текущей жизни готовы и экран можно показывать; не дольше capMs ожидания. Раз показанный экран
 * назад не прячется, пока не началась другая жизнь.
 */
export function usePeopleDrawn(capMs: number): boolean {
  const snap = useSnapshot();
  const ready = useSyncExternalStore(subscribe, () => done, () => done) === stageOf(snap);
  const [late, setLate] = useState(-1);
  const seen = useRef(-1);
  if (ready || late === snap.lifeSeq) seen.current = snap.lifeSeq;
  const waiting = snap.status === 'ready' && seen.current !== snap.lifeSeq;
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => setLate(snap.lifeSeq), capMs);
    return () => clearTimeout(id);
  }, [waiting, snap.lifeSeq, capMs]);
  return seen.current === snap.lifeSeq;
}

/** Шрифты и картинки, которые видны на первых экранах; грузятся с запуска вместе с деталями людей. */
const FACES = ['500 20px Fredoka', '600 20px Fredoka', '700 20px Fredoka', '500 20px Rubik', '600 20px Rubik', '700 20px Rubik'];
let basics: Promise<unknown> | null = null;
export function loadBasics(images: string[]): Promise<unknown> {
  loadPeeps();
  basics ??= Promise.allSettled([
    ...FACES.map(f => document.fonts?.load(f, 'Aa Яя')),
    ...images.map(src => { const im = new Image(); im.src = src; return im.decode(); }),
  ]);
  return basics;
}
/** true — шрифты и картинки первых экранов на месте (не дольше capMs). */
export function useBasics(images: string[], capMs: number): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let live = true;
    const show = () => { if (live) setOk(true); };
    void loadBasics(images).then(show);
    const id = setTimeout(show, capMs);
    return () => { live = false; clearTimeout(id); };
    // Набор картинок постоянный.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ok;
}
