// Вкладка «Жизнь» (LiveCute холста; 17.11 — шаг 4 листа «Жизнь · шаги»): светлая шапка с семьёй и показателями
// наверху, кнопки «до решения» и пауза, на стыке шапки и плашек — полоса года (возраст), под ней две плашки
// (занятие, деньги), ниже блок с вкладками «Журнал» и «Фокус». Все значения — из снимка
// адаптера (life, journal); формул здесь нет. После смерти (frame «died»)
// вкладка замирает: управление временем скрыто, сцена приглушена, сверху
// журнала — последняя запись die() оригинала.
import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { useSnapshot } from '../../adapters/useGame';
import type { Snapshot } from '../../adapters/gameAdapter';
import type { JournalEntryVM } from '../../adapters/viewModels';
import type { StatKey } from '../../ui/components';
import { useReducedMotion } from '../../ui/motionPrefs';
import type { TabProps } from './tabs/types';
import { Scene, type StatFlash } from './parts/Scene';
import { Journal } from './parts/Journal';
import { Plates } from './parts/Plates';
import { YearBar } from './parts/YearBar';
import { useCountUp } from './parts/lifeHooks';
import { Flyer, useAward } from './parts/useAward';
import './lifeTab.css';

export function LifeTab({ active }: TabProps) {
  const snap = useSnapshot();
  const reduced = useReducedMotion();
  // Уходящая копия экрана (active=false при появлении) не повторяет входную анимацию.
  const k = useCountUp(reduced, !active);
  const track = useJournalTrack(snap.journal, snap.lifeSeq);
  const flash = useStatFlash(track, snap.lastChoice);
  const life = snap.life;
  const box = useRef<HTMLElement | null>(null);
  const award = useAward(snap.lastChoice, box, track.freshFrom, life?.stats ?? null, reduced);
  // Жизнь закончилась: экран замирает (LiveCute frame «died»), окно смерти — в LifeScreen.
  const over = snap.lifePhase === 'dead';
  if (!life) {
    return <section className="lt lt--empty"><p className="lt__wait" role="status">{t('life.loadingLife')}</p></section>;
  }
  return (
    <section ref={box} className={`lt ${over ? 'is-over' : ''}`} aria-label={t('tab.life')}>
      <div className="lt__sky" aria-hidden="true" />
      <Scene life={life} k={k} enabled={active} over={over} flash={flash} award={award.view} />
      <YearBar age={life.age} over={over} />
      <Plates life={life} />
      <Journal journal={snap.journal} offset={track.offset} freshFrom={track.freshFrom} reduced={reduced} lifeSeq={snap.lifeSeq} over={over} life={life} enabled={active} award={!!snap.lastChoice} />
      {award.flights.map(f => <Flyer key={f.id} f={f} />)}
    </section>
  );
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
      return { ...tr, journal, offset: base, freshFrom: base + journal.length, fresh: [] };
    }
    offset += prev.length - 1 - idx;
    start = idx + 1;
  }
  const fresh = journal.slice(start);
  return { seq: tr.seq, journal, offset, freshFrom: offset + start, batch: fresh.length ? tr.batch + 1 : tr.batch, fresh };
}

function useJournalTrack(journal: JournalEntryVM[], seq: number): JournalTrack {
  const [tr, setTr] = useState<JournalTrack>(() => ({ seq, journal, offset: 0, freshFrom: journal.length, batch: 0, fresh: [] }));
  if (tr.seq !== seq) {
    const next: JournalTrack = { seq, journal, offset: 0, freshFrom: journal.length, batch: tr.batch, fresh: [] };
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

// ---- Изменения показателей рядом с полосами ----
// Сумма fx новых записей (изменения, которые посчитал core) на 1,6 с
// (motion.json sequences.statDelta). Изменения от решения показывает useAward: они летят из журнала.

function sumFx(entries: JournalEntryVM[]): Partial<Record<StatKey, number>> | null {
  const d: Partial<Record<StatKey, number>> = {};
  let any = false;
  for (const e of entries) for (const f of e.fx) { d[f.k] = (d[f.k] ?? 0) + f.d; any = true; }
  if (!any) return null;
  for (const key of Object.keys(d) as StatKey[]) if (!d[key]) delete d[key];
  return Object.keys(d).length ? d : null;
}

function useStatFlash(track: JournalTrack, lastChoice: Snapshot['lastChoice']): StatFlash | null {
  const [flash, setFlash] = useState<StatFlash | null>(null);
  const seqRef = useRef(0);
  useEffect(() => {
    if (!track.fresh.length || lastChoice) return;
    const d = sumFx(track.fresh);
    if (d) setFlash({ id: ++seqRef.current, d });
    // Только при новой пачке записей.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.batch]);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(id);
  }, [flash]);
  return flash;
}
