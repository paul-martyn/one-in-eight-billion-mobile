// Экран решений поверх вкладки «Жизнь». Два открытых ответа — карточка (SwipeCard), всё остальное — общая мысль
// (Thought). «Жизнь» под ним не двигается: экран решений проявляется поверх целиком, и герой появляется уже на нём.
// Окна с итогом нет: выбор сразу применяется командой adapter.choose, экран жизни возвращается, запись появляется в
// журнале, изменения летят к показателям (useStatFlights в LifeTab).
// Защита от случайного нажатия: у оригинала 700 мс (203091), здесь — пока ответы появляются.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, usePresence } from 'motion/react';
import { gestureId, useAdapter, useCoreView, useSnapshot } from '../../../adapters/useGame';
import type { DecisionVM, LifeVM } from '../../../adapters/viewModels';
import type { AnswerVM } from '../../../adapters/vm/answers';
import { householdAppearances, type PersonLook } from '../../../adapters/vm/appearance';
import { decisionExtra, type DecisionExtraVM } from '../../../adapters/vm/life';
import { t } from '../../../i18n';
import { useFrame } from '../../../ui/frame/Frame';
import { useReducedMotion } from '../../../ui/motionPrefs';
import { useSharedCoreView } from '../../../ui/people/hooks';
import { usePeepsReady } from '../../../ui/people/PersonArt';
import { isPet } from './art';
import { Situation, WorldHint, type Question } from './parts';
import { SwipeCard } from './SwipeCard';
import { Thought } from './Thought';
import './decision.css';

const DEC_ARM_MS = 900;
/** Уход экрана после выбора (decision.css, dc-uncover); карточка к этому времени уже почти улетела, и половины фона расходятся. */
const LEAVE_MS = 400, LEAVE_DUO_MS = 400;
/** Вход закончен: класс is-entering снимается, и анимации появления больше не повторяются. */
const ENTER_MS = 1900;

export function DecisionLayer({ open, life }: { open: boolean; life: LifeVM }) {
  const { lifeSeq } = useSnapshot();
  const extra = useCoreView(decisionExtra);
  const people = useSharedCoreView(householdAppearances);
  const look = people?.find(p => p.role === 'me')?.look ?? null;
  // Счётчик ответов: каждый следующий вопрос, даже с тем же id, — новый экран со своей защитой.
  const [answered, setAnswered] = useState(0);
  const pending = life.pending;
  return (
    <AnimatePresence>
      {open && pending ? (
        <Stage
          key={`${lifeSeq}:${pending.id}:${answered}`} pending={pending} extra={extra?.id === pending.id ? extra : null} look={look}
          initial={Array.from(life.given || life.name || '?')[0] ?? '?'} onAnswered={() => setAnswered(n => n + 1)}
        />
      ) : null}
    </AnimatePresence>
  );
}

function Stage({ pending, extra, look, initial, onAnswered }: {
  pending: DecisionVM; extra: DecisionExtraVM | null; look: PersonLook | null; initial: string; onAnswered: () => void;
}) {
  const adapter = useAdapter();
  const reduced = useReducedMotion();
  const [present, remove] = usePresence();
  const drawn = usePeepsReady();
  const { top, bottom } = useFrame();
  const titleId = useId();
  const root = useRef<HTMLDivElement | null>(null);
  const [entering, setEntering] = useState(!reduced);
  const [hint, setHint] = useState<HTMLElement | null>(null);

  const q: Question = { id: pending.id, title: pending.title, body: extra?.body ?? pending.body, note: extra?.note ?? '', fact: pending.fact, famLine: extra?.famLine ?? '' };
  // Животные называются коротко и одним списком («Собака», «Кошка», «Рыбка»…).
  const answers = useMemo<AnswerVM[]>(() => (
    extra?.answers ?? pending.choices.map(c => ({ k: c.k, label: c.label, value: null, fx: [], later: [], notes: c.sub ? [c.sub] : [], locked: false }))
  ).map(a => (extra?.nameInput && isPet(a.k) ? { ...a, label: t(`life.dec.pet.${a.k}`) } : a)), [extra, pending]);
  const [first, second] = answers;
  const duo = answers.length === 2 && first && second && !first.locked && !second.locked && !extra?.nameInput ? [first, second] as const : null;

  const isDuo = duo !== null;
  useEffect(() => {
    if (present) return;
    const id = setTimeout(() => remove?.(), reduced ? 0 : isDuo ? LEAVE_DUO_MS : LEAVE_MS);
    return () => clearTimeout(id);
  }, [present, remove, reduced, isDuo]);

  const shownAt = useRef(performance.now());
  const chosen = useRef(false);
  const ready = useCallback(() => !chosen.current && performance.now() - shownAt.current >= DEC_ARM_MS, []);
  const busy = useCallback(() => chosen.current, []);
  const choose = useCallback((k: string, note: string) => {
    if (!ready()) return;
    chosen.current = true;
    adapter.choose(gestureId(), pending.id, k, note);
    onAnswered();
  }, [adapter, pending.id, ready, onAnswered]);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    root.current?.focus({ preventScroll: true });
    return () => { if (back?.isConnected) back.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const id = setTimeout(() => setEntering(false), ENTER_MS);
    return () => clearTimeout(id);
  }, []);

  const person = <span className="dc-initial">{initial}</span>;
  const situation = <Situation q={q} titleId={titleId} onHint={setHint} />;
  return (
    <div className={`dc-layer${present ? '' : isDuo ? ' is-parting' : ' is-leaving'}`} inert={present ? undefined : true}>
      <div
        ref={root} className={`dc${duo ? ' dc--duo' : ''}${entering ? ' is-entering' : ''}`}
        role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        style={{ '--dc-top': `${top}px`, '--dc-bottom': `${bottom}px` } as React.CSSProperties}
      >
        {duo ? (
          <SwipeCard
            root={root} answers={duo} look={drawn ? look : null} reduced={reduced} ready={ready} busy={busy} onChoose={choose}
            fallback={person}
          >{situation}</SwipeCard>
        ) : (
          <>
            {situation}
            <Thought root={root} answers={answers} nameInput={extra?.nameInput ?? null} look={drawn ? look : null} reduced={reduced} ready={ready} onChoose={choose} fallback={person} />
          </>
        )}
        {hint ? <WorldHint fact={q.fact} from={hint} onClose={() => setHint(null)} /> : null}
      </div>
    </div>
  );
}
