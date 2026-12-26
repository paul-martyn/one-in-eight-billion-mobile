// Экран решений поверх вкладки «Жизнь». Два открытых ответа — карточка (SwipeCard), всё остальное — общая мысль
// (Thought). Показатели, полосы и журнал на это время уезжают, остаётся герой и вопрос (lf.is-deciding в lifeTab.css).
// Окна с итогом нет: выбор сразу применяется командой adapter.choose, экран жизни возвращается, запись появляется в
// журнале, изменения летят к показателям (useAward в LifeTab).
// Защита от случайного нажатия: у оригинала 700 мс (203091), здесь — пока ответы появляются.
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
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
/** Уход экрана после выбора, с. */
const LEAVE_S = 0.26;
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
  const present = useIsPresent();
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

  // Карточка рисует героя сама — тот, что в сцене, гаснет (lifeTab.css).
  const kind = duo ? 'card' : 'thought';
  useLayoutEffect(() => { root.current?.closest<HTMLElement>('.lf')?.setAttribute('data-decision', kind); }, [kind]);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    root.current?.focus({ preventScroll: true });
    return () => { if (back?.isConnected) back.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const id = setTimeout(() => setEntering(false), ENTER_MS);
    return () => clearTimeout(id);
  }, []);

  const situation = <Situation q={q} titleId={titleId} onHint={setHint} />;
  return (
    <motion.div className="dc-layer" exit={{ opacity: 0, transition: { duration: reduced ? 0 : LEAVE_S } }} inert={present ? undefined : true}>
      <div
        ref={root} className={`dc${duo ? ' dc--duo' : ''}${entering ? ' is-entering' : ''}${present ? '' : ' is-leaving'}`}
        role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        style={{ '--dc-top': `${top}px`, '--dc-bottom': `${bottom}px` } as React.CSSProperties}
      >
        {duo ? (
          <SwipeCard
            root={root} answers={duo} look={drawn ? look : null} reduced={reduced} ready={ready} busy={busy} onChoose={choose}
            fallback={<span className="dc-initial">{initial}</span>}
          >{situation}</SwipeCard>
        ) : (
          <>
            {situation}
            <Thought root={root} answers={answers} nameInput={extra?.nameInput ?? null} look={drawn ? look : null} reduced={reduced} ready={ready} onChoose={choose} />
          </>
        )}
        {hint ? <WorldHint fact={q.fact} from={hint} onClose={() => setHint(null)} /> : null}
      </div>
    </motion.div>
  );
}
