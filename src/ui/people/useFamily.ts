// Порядок показа перемен в семье. Сцена не перескакивает к новому снимку, а проходит перемены по шагам: сначала
// тихо тают умершие, потом облачка (кто уехал), потом волна (кто повзрослел), потом прыжки (кто появился). Перемены, которые случились
// по дороге, показываются следующим заходом — сразу все вместе, очередь не копится.
import { useEffect, useRef, useState } from 'react';
import { familyChange, type FamilyMember } from './familyChange';
import { CLOUD_COVER_MS, CLOUD_MS, FADE_MS, HOP_MS, SLIDE_MS, WAVE_MS, cloudDelay, hopDelay } from './familyMoves';

/** Одна раскладка семьи. Во время волны их две: прежняя и новая, у новой номер больше. */
export type FamilyLayer<M> = { id: number; members: M[] };
/** Что сейчас происходит и с кем (ключи людей). */
export type FamilyStep = { kind: 'still' | 'fade' | 'cloud' | 'wave' | 'hop'; who: string[] };
type View<M> = { layers: FamilyLayer<M>[]; step: FamilyStep };

type Options<M> = {
  drawing: (look: NonNullable<FamilyMember['look']>) => string;
  /** Кого больше нет в живых (look.id). */
  lost?: string[] | undefined;
  /** Готовит снимки людей заранее, чтобы движение не началось с пустого места. */
  prepare: (members: M[]) => Promise<unknown>;
  /** Без движения: сокращённый режим, пропуск до конца, жизнь закончилась. */
  instant: boolean;
  /** Подождать перед показом, мс: экран решения ещё растворяется. */
  delay: number;
  onBusy?: ((busy: boolean) => void) | undefined;
};

/** Дольше этого снимки не ждём. */
const PREPARE_MS = 1500;
const wait = (ms: number) => new Promise<void>(ok => { setTimeout(ok, ms); });
const still: FamilyStep = { kind: 'still', who: [] };

export function useFamily<M extends FamilyMember>(target: M[], opts: Options<M>): View<M> {
  const [view, setView] = useState<View<M>>(() => ({ layers: [{ id: 0, members: target }], step: still }));
  const want = useRef(target), now = useRef(opts), on = useRef(view.layers[0]!), run = useRef(0), going = useRef(false);
  want.current = target;
  now.current = opts;

  useEffect(() => () => {
    run.current++;
    if (going.current) { going.current = false; now.current.onBusy?.(false); }
  }, []);
  useEffect(() => {
    const o = now.current;
    const show = (members: M[], step: FamilyStep = still) => {
      on.current = { id: on.current.id, members };
      setView({ layers: [on.current], step });
    };
    const stop = () => {
      run.current++;
      if (going.current) { going.current = false; o.onBusy?.(false); }
    };
    const change = () => familyChange(on.current.members, want.current, now.current.drawing);
    const quiet = (c: ReturnType<typeof change>) => !c.left.length && !c.joined.length && !c.aged.length;

    if (o.instant) { stop(); show(want.current); return; }
    if (going.current) return; // показ идёт и сам дойдёт до последнего снимка
    const first = change();
    if (quiet(first)) {
      // Чаще всего не изменилось ничего: снимок игры новый, а люди те же.
      const seen = on.current.members;
      const same = seen.length === first.next.length && first.next.every((m, i) => m.key === seen[i]!.key && o.drawing(m.look!) === o.drawing(seen[i]!.look!));
      if (same) on.current.members = first.next;
      else show(first.next);
      return;
    }

    const id = ++run.current;
    const live = () => run.current === id;
    going.current = true;
    o.onBusy?.(true);
    void (async () => {
      let pause = o.delay;
      for (;;) {
        await Promise.all([Promise.race([now.current.prepare(want.current), wait(PREPARE_MS)]), wait(pause)]);
        if (!live()) return;
        pause = 0;
        const c = change();
        if (quiet(c)) { show(c.next); break; }
        const keys = (list: M[]) => list.map(m => m.key);
        // Ключ на сцене мог остаться от прежнего имени, поэтому умершие ищутся по look.id.
        const isLost = (m: M) => !!now.current.lost?.includes(m.look!.id);
        const died = keys(c.left.filter(isLost)), moved = keys(c.left.filter(m => !isLost(m)));
        if (died.length) {
          show(on.current.members, { kind: 'fade', who: died });
          await wait(FADE_MS);
          if (!live()) return;
          show(on.current.members.filter(m => !died.includes(m.key)));
          await wait(SLIDE_MS);
          if (!live()) return;
        }
        if (moved.length) {
          const gone = new Set(moved), last = cloudDelay(moved.length - 1, moved.length);
          show(on.current.members, { kind: 'cloud', who: moved });
          await wait(last + CLOUD_COVER_MS + 20);
          if (!live()) return;
          show(on.current.members.filter(m => !gone.has(m.key)));
          await wait(Math.max(SLIDE_MS, CLOUD_MS - CLOUD_COVER_MS));
          if (!live()) return;
        }
        const fresh = new Set(keys(c.joined));
        const stay = c.next.filter(m => !fresh.has(m.key));
        if (c.aged.length) {
          const from = on.current;
          on.current = { id: from.id + 1, members: stay };
          setView({ layers: [from, on.current], step: { kind: 'wave', who: keys(c.aged) } });
          await wait(WAVE_MS + 40);
          if (!live()) return;
          show(stay);
        }
        if (c.joined.length) {
          show(c.next, { kind: 'hop', who: keys(c.joined) });
          await wait(hopDelay(c.joined.length - 1, c.joined.length) + HOP_MS + 40);
          if (!live()) return;
        }
        show(c.next);
      }
      going.current = false;
      now.current.onBusy?.(false);
    })();
  }, [target, opts.instant]);

  return view;
}
