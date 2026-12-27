// Вкладка «Жизнь» (LiveCute холста; 17.11 — шаг 4 листа «Жизнь · шаги»): светлая шапка с семьёй и показателями
// наверху, кнопки «до решения» и пауза, на стыке шапки и плашек — полоса года (возраст), под ней две плашки
// (занятие, деньги), ниже блок с вкладками «Журнал» и «Фокус». Все значения — из снимка
// адаптера (life, journal); формул здесь нет. После смерти (frame «died»)
// вкладка замирает: управление временем скрыто, сцена приглушена, сверху
// журнала — последняя запись die() оригинала.
import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../../i18n';
import { useSnapshot } from '../../adapters/useGame';
import type { JournalEntryVM, LifeVM } from '../../adapters/viewModels';
import type { StatKey } from '../../ui/components';
import { useReducedMotion } from '../../ui/motionPrefs';
import type { TabProps } from './tabs/types';
import { Scene } from './parts/Scene';
import { Journal } from './parts/Journal';
import { Plates } from './parts/Plates';
import { YearBar } from './parts/YearBar';
import { useStatFlights } from './parts/useStatFlights';
import './lifeTab.css';

/** Экран решения успевает раствориться, и только потом семья меняется. */
const AFTER_CHOICE_MS = 500;

export function LifeTab({ active, onBusy, calling = false }: TabProps) {
  const snap = useSnapshot();
  const reduced = useReducedMotion();
  const { journal, waiting } = useJournalQueue(snap.journal, snap.lifeSeq, {
    now: !!snap.lastChoice || snap.skipping || snap.lifePhase !== 'life', fast: !!snap.life?.fastForward,
  });
  const [familyBusy, setFamilyBusy] = useState(false);
  const track = useJournalTrack(journal, snap.lifeSeq);
  const life = snap.life;
  const box = useRef<HTMLElement | null>(null);
  const target = useMemo(() => (life ? statsNow(life, waiting) : null), [life, waiting]);
  const { shown, flying } = useStatFlights({
    batch: track.batch, fresh: track.fresh, freshFrom: track.freshFrom, resets: track.resets, target,
    lastChoice: snap.lastChoice, box, reduced, fast: !!life?.fastForward, instant: snap.skipping,
  });
  // Решение ждёт, пока журнал и показатели покажут уже случившееся.
  const busy = waiting.length > 0 || familyBusy || flying;
  useEffect(() => { onBusy?.(busy); }, [onBusy, busy]);
  // Жизнь закончилась: экран замирает (LiveCute frame «died»), окно смерти — в LifeScreen.
  const over = snap.lifePhase === 'dead';
  if (!life || !shown) {
    return <section className="lt lt--empty"><p className="lt__wait" role="status">{t('life.loadingLife')}</p></section>;
  }
  return (
    <section ref={box} className={`lt ${over ? 'is-over' : ''}`} aria-label={t('tab.life')}>
      <Scene life={life} stats={shown} enabled={active} over={over} calling={calling} key={snap.lifeSeq} instant={snap.skipping} delay={snap.lastChoice ? AFTER_CHOICE_MS : 0} onBusy={setFamilyBusy} />
      <YearBar age={life.age} over={over} />
      <Plates life={life} />
      <Journal journal={journal} offset={track.offset} freshFrom={track.freshFrom} reduced={reduced} lifeSeq={snap.lifeSeq} over={over} life={life} enabled={active} award={!!snap.lastChoice} />
    </section>
  );
}

/**
 * Показатель меняется вместе со своей записью: изменения записей, которые ещё ждут очереди, пока не видны. У краёв шкалы
 * ядро могло учесть меньше, чем в записи, — там значение сразу настоящее.
 */
function statsNow(life: LifeVM, waiting: JournalEntryVM[]): Record<StatKey, number> {
  const out = { ...life.stats };
  for (const k of Object.keys(out) as StatKey[]) {
    if (out[k] <= 0 || out[k] >= 100) continue;
    for (const e of waiting) for (const f of e.fx) if (f.k === k) out[k] -= f.d;
    out[k] = Math.max(0, Math.min(100, out[k]));
  }
  return out;
}

// ---- Новые записи журнала ----
// Журнал оригинала ограничен 1500 записями (старые удаляются), поэтому индекс
// записи в снимке может сдвигаться. Здесь ведётся постоянный номер записи
// (offset + индекс) и граница «новых» записей: только они появляются с
// анимацией, история при первом показе — без неё.

export type JournalTrack = {
  seq: number;
  journal: JournalEntryVM[];
  /** Сколько записей этой жизни уже удалено из начала журнала. */
  offset: number;
  /** Постоянный номер, начиная с которого записи появились «вживую». */
  freshFrom: number;
  /** Счётчик пачек новых записей и сама последняя пачка. */
  batch: number;
  fresh: JournalEntryVM[];
  /** Сколько раз журнал заменялся целиком. */
  resets: number;
};

const same = (a: JournalEntryVM | undefined, b: JournalEntryVM | undefined) =>
  !!a && !!b && (a === b || (a.text === b.text && a.age === b.age && a.kind === b.kind));

function advanceTrack(tr: JournalTrack, journal: JournalEntryVM[]): JournalTrack {
  const prev = tr.journal;
  const last = prev[prev.length - 1];
  let offset = tr.offset;
  let start: number;
  if (!last) start = 0;
  else if (journal.length >= prev.length && same(journal[prev.length - 1], last)) start = prev.length;
  else {
    let idx = -1;
    for (let i = journal.length - 1; i >= Math.max(0, journal.length - 400); i--) {
      if (same(journal[i], last)) { idx = i; break; }
    }
    if (idx < 0) {
      // Журнал заменён целиком: новые ключи, без анимации.
      const base = tr.offset + prev.length;
      return { ...tr, journal, offset: base, freshFrom: base + journal.length, fresh: [], resets: tr.resets + 1 };
    }
    offset += prev.length - 1 - idx;
    start = idx + 1;
  }
  const fresh = journal.slice(start);
  return { ...tr, journal, offset, freshFrom: offset + start, batch: fresh.length ? tr.batch + 1 : tr.batch, fresh };
}

function useJournalTrack(journal: JournalEntryVM[], seq: number): JournalTrack {
  const [tr, setTr] = useState<JournalTrack>(() => ({ seq, journal, offset: 0, freshFrom: journal.length, batch: 0, fresh: [], resets: 0 }));
  if (tr.seq !== seq) {
    const next: JournalTrack = { seq, journal, offset: 0, freshFrom: journal.length, batch: tr.batch, fresh: [], resets: tr.resets + 1 };
    setTr(next);
    return next;
  }
  if (tr.journal !== journal) {
    const next = advanceTrack(tr, journal);
    setTr(next);
    return next;
  }
  return tr;
}

// ---- Очередь записей ----
// Ядро может добавить несколько записей сразу. На экране они появляются по одной: следующая — когда предыдущая уже
// встала на место. Чем больше накопилось, тем короче пауза, чтобы журнал не отставал от жизни. Решение игрока и конец
// жизни очередь не ждут (now).

const QUEUE_MS = 650, QUEUE_LONG_MS = 400, QUEUE_FAST_MS = 160;
/** Накопилось больше — это уже не новости, а прожитые годы: показываются сразу. */
const QUEUE_MAX = 12;
const NOBODY: JournalEntryVM[] = [];

function useJournalQueue(all: JournalEntryVM[], seq: number, { now, fast }: { now: boolean; fast: boolean }): { journal: JournalEntryVM[]; waiting: JournalEntryVM[] } {
  const raw = useJournalTrack(all, seq);
  const end = raw.offset + all.length;
  // seen — постоянный номер, до которого записи уже показаны.
  const [st, setSt] = useState({ resets: raw.resets, seen: end });
  let seen = Math.max(st.seen, raw.offset);
  if (now || st.resets !== raw.resets || seen > end || end - seen > QUEUE_MAX) seen = end;
  if (seen !== st.seen || st.resets !== raw.resets) setSt({ resets: raw.resets, seen });
  const last = useRef(-Infinity);
  const left = end - seen;
  const gap = fast || left > 6 ? QUEUE_FAST_MS : left > 3 ? QUEUE_LONG_MS : QUEUE_MS;
  const at = seen - raw.offset;
  // Решение и его последствие — одна карточка, поэтому и появляются вместе.
  const step = all[at]?.kind === 'dec' && all[at + 1]?.out ? 2 : 1;
  useEffect(() => {
    if (!left) return;
    const id = setTimeout(() => {
      last.current = performance.now();
      setSt(s => ({ ...s, seen: seen + step }));
    }, Math.max(0, last.current + gap - performance.now()));
    return () => clearTimeout(id);
  }, [left, seen, step, gap]);
  return useMemo(() => (left ? { journal: all.slice(0, at), waiting: all.slice(at) } : { journal: all, waiting: NOBODY }), [all, at, left]);
}
