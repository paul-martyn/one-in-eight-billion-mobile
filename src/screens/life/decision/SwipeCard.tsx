// Решение с двумя открытыми ответами: карточка с героем и ситуацией, экран поделён на два цвета. Карточку ведут к
// ответу — его цвет заливает экран, ответ растёт к середине; отпустили за порогом или смахнули — решено. Нажатие на
// ответ наклоняет карточку и показывает условия с «Назад» и «Выбрать». Положение (--dx, --p, --l, --r) пишется прямо в
// стили корня, без перерисовки React.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from 'react';
import { t } from '../../../i18n';
import type { AnswerVM } from '../../../adapters/vm/answers';
import type { PersonLook } from '../../../adapters/vm/appearance';
import { useBack } from '../../../flow/useBack';
import { useFrame } from '../../../ui/frame/Frame';
import { PersonFigure } from '../../../ui/people/PersonArt';
import { BODY_BOX } from '../../../ui/peeps/peeps';
import { tallOf } from './hero';
import { capital, Effects, hasMore, Row } from './parts';

type Side = -1 | 1;
/** Карточку увели на столько — ответ раскрыт целиком; чуть раньше отпускание уже решает. */
const FAR = 104, ARMED = 0.92;
/** Быстрый взмах: путь (единицы кадра) и скорость (единиц в мс). */
const FLICK_WAY = 36, FLICK_SPEED = 0.4;
/** Качание-подсказка: карточка и ответы встали на места (около 1 с), ситуацию успели начать читать — и только потом. */
const NUDGE_AFTER = 3000, NUDGE_RETRY = 1000, NUDGE_MS = 1300, NUDGE_WAY = 46;
/** Наибольший видимый рост героя и воздух над головой. */
const HERO_MAX = 205, HERO_AIR = 44;
/** Ниже этого картинке тесно: шрифт ситуации уменьшается. */
const PIC_MIN = 130;
/** Подсказка качанием — один раз за запуск игры; кто уже повёл карточку сам, тому она не нужна. */
let nudged = false;

export function SwipeCard({ root, answers, look, reduced, ready, busy, onChoose, fallback, children }: {
  root: RefObject<HTMLDivElement | null>;
  answers: readonly [AnswerVM, AnswerVM]; look: PersonLook | null; reduced: boolean;
  ready: () => boolean; busy: () => boolean; onChoose: (k: string, note: string) => void;
  fallback: ReactNode;
  /** Вопрос и ситуация. */
  children: ReactNode;
}) {
  const { H, k } = useFrame();
  const area = useRef<HTMLDivElement | null>(null);
  const card = useRef<HTMLDivElement | null>(null);
  const pic = useRef<HTMLDivElement | null>(null);
  const [lean, setLean] = useState<Side | null>(null);
  const [figure, setFigure] = useState(HERO_MAX);
  const drag = useRef<{ x: number; d: number; v: number; t: number; id: number; on: boolean } | null>(null);
  const moved = useRef(false);

  const slide = useCallback((x: number) => {
    const s = area.current;
    if (!s) return;
    const p = Math.max(-1, Math.min(1, x / FAR));
    s.style.setProperty('--dx', `${x}px`);
    s.style.setProperty('--p', String(p));
    s.style.setProperty('--l', String(Math.max(0, -p)));
    s.style.setProperty('--r', String(Math.max(0, p)));
    s.dataset.arm = Math.abs(p) < ARMED ? '' : p < 0 ? 'l' : 'r';
  }, []);

  // Подгонка: ответы крупно, пока помещаются в свою половину; герою — всё место над текстом.
  const fit = useCallback(() => {
    const s = area.current, p = pic.current, el = root.current;
    if (!s || !p || !el) return;
    for (const b of s.querySelectorAll<HTMLElement>('.dc-side')) {
      const label = b.querySelector<HTMLElement>('.dc-label')!;
      for (const size of ['big', 'mid', 'low', 'min']) {
        label.dataset.size = size;
        if (b.scrollHeight <= b.clientHeight && label.scrollWidth <= label.clientWidth) break;
      }
    }
    for (const size of ['', 'tight', 'small']) {
      el.dataset.fit = size;
      if (p.clientHeight >= PIC_MIN) break;
    }
    setFigure((Math.max(40, Math.min(HERO_MAX, p.clientHeight - HERO_AIR)) * BODY_BOX.h) / tallOf(p));
  }, [root]);
  useLayoutEffect(() => { slide(0); }, [slide]);
  useLayoutEffect(fit, [fit, H, answers, look]);
  useEffect(() => { let on = true; document.fonts?.ready.then(() => { if (on) fit(); }); return () => { on = false; }; }, [fit]);

  // Карточка один раз сама качается в стороны: видно, что её можно вести.
  const leaning = useRef(false);
  leaning.current = lean !== null;
  useEffect(() => {
    if (nudged || reduced) return;
    let raf = 0, id = 0;
    const nudge = () => {
      const s = area.current;
      if (!s || nudged || drag.current || leaning.current || busy()) return;
      // Открыта справка «Как в мире»: карточка под тенью, качание пропало бы зря.
      if (root.current?.querySelector('.dc-veil')) { id = window.setTimeout(nudge, NUDGE_RETRY); return; }
      nudged = true;
      const t0 = performance.now();
      s.dataset.drag = '';
      const step = () => {
        if (drag.current?.on || leaning.current || busy()) return;
        const q = (performance.now() - t0) / NUDGE_MS;
        if (q >= 1) { delete s.dataset.drag; slide(0); return; }
        slide(-Math.sin(q * 2 * Math.PI) * NUDGE_WAY * Math.sqrt(Math.sin(Math.PI * q)));
        raf = requestAnimationFrame(step);
      };
      step();
    };
    id = window.setTimeout(nudge, NUDGE_AFTER);
    return () => { clearTimeout(id); cancelAnimationFrame(raf); };
  }, [reduced, slide, busy, root]);

  const leanTo = (n: Side) => {
    const s = area.current;
    if (!s || !ready()) return;
    delete s.dataset.drag;
    slide(0);
    s.style.setProperty(n < 0 ? '--l' : '--r', '1');
    s.style.setProperty('--p', String(n * 0.5));
    s.style.setProperty('--dx', `${n * 26}px`);
    setLean(n);
  };
  const unlean = () => { setLean(null); slide(0); };
  useBack(unlean, { layer: 'dialog', enabled: lean !== null });

  const toss = (n: Side) => {
    const s = area.current, c = card.current;
    if (!s || !c || !ready()) return slide(0);
    const from = getComputedStyle(c).transform;
    delete s.dataset.drag;
    s.style.setProperty(n < 0 ? '--l' : '--r', '1');
    s.dataset.arm = n < 0 ? 'l' : 'r';
    if (!reduced) {
      c.animate([{ transform: from }, { transform: `translate(${n * 430}px, -20px) rotate(${n * 20}deg)` }],
        { duration: 270, easing: 'cubic-bezier(0.4, 0, 0.8, 0.7)', fill: 'forwards' });
    }
    onChoose(answers[n < 0 ? 0 : 1].k, '');
  };

  const onDown = (e: RPointerEvent) => {
    moved.current = false;
    if (!e.isPrimary || !ready() || (e.target as Element).closest('.dc-globe')) return;
    drag.current = { x: e.clientX, d: 0, v: 0, t: e.timeStamp, id: e.pointerId, on: false };
  };
  const onMove = (e: RPointerEvent) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const d = (e.clientX - g.x) / k;
    if (!g.on) {
      if (Math.abs(d) < 8) return;
      g.on = moved.current = nudged = true;
      try { area.current?.setPointerCapture(g.id); } catch { /* указатель уже отпущен */ }
      if (lean !== null) setLean(null);
      root.current?.classList.remove('is-entering');
      if (area.current) area.current.dataset.drag = '';
    }
    const dt = e.timeStamp - g.t;
    if (dt > 0) g.v = 0.6 * g.v + (0.4 * (d - g.d)) / dt;
    g.d = d;
    g.t = e.timeStamp;
    slide(d);
  };
  const onEnd = (cancelled: boolean) => {
    const g = drag.current;
    drag.current = null;
    if (moved.current) setTimeout(() => { moved.current = false; }, 40); // click после ведения — не нажатие
    if (!g?.on) return;
    const n: Side = g.d < 0 ? -1 : 1;
    if (!cancelled && (Math.abs(g.d) > FAR * ARMED || (Math.abs(g.d) > FLICK_WAY && g.v * n > FLICK_SPEED))) { toss(n); return; }
    if (area.current) delete area.current.dataset.drag;
    slide(0);
  };

  const about = (a: AnswerVM) => capital(a.notes.join(', '));
  return (
    <div
      ref={area} className={`dc-duo${lean !== null ? ' is-lean' : ''}`} data-lean={lean === null ? undefined : lean < 0 ? 'l' : 'r'}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => onEnd(false)} onPointerCancel={() => onEnd(true)}
      onClickCapture={e => { if (moved.current) { e.stopPropagation(); e.preventDefault(); } }}
      onClick={e => { if (lean !== null && !(e.target as Element).closest('button, .dc-confirm')) unlean(); }}
    >
      <div className="dc-halves" aria-hidden="true"><i className="is-l" /><i className="is-r" /></div>
      <div ref={card} className="dc-card">
        <div ref={pic} className={`dc-pic${reduced ? '' : ' is-alive'}`}><PersonFigure look={look} height={figure} fallback={fallback} /></div>
        {children}
      </div>
      <div className="dc-low">
        <div className="dc-sides" inert={lean !== null ? true : undefined}>
          {answers.map((a, i) => (
            <button key={a.k} type="button" data-k={a.k} className={`dc-side ${i ? 'is-r' : 'is-l'}`} onClick={() => leanTo(i ? 1 : -1)}>
              <span className="dc-side__in"><Row a={a} /></span>
            </button>
          ))}
        </div>
        <div className="dc-why" aria-hidden="true">
          <p className="is-tip">{t('life.dec.swipe')}</p>
          {answers.map((a, i) => <p key={a.k} className={`${i ? 'is-r' : 'is-l'}${hasMore(a) ? '' : ' is-release'}`}><span><Effects a={a} /> {about(a) || (hasMore(a) ? '' : t('life.dec.release'))}</span></p>)}
        </div>
        {answers.map((a, i) => {
          const on = lean === (i ? 1 : -1);
          return (
            <div key={a.k} className={`dc-confirm ${i ? 'is-r' : 'is-l'}`} inert={on ? undefined : true}>
              <div className="dc-confirm__head"><Row a={a} /></div>
              {hasMore(a) ? <p><Effects a={a} /> {about(a)}</p> : null}
              <div className="dc-acts">
                <button type="button" className="dc-back" onClick={unlean}>{t('life.dec.back')}</button>
                <button type="button" className="dc-yes" onClick={() => toss(i ? 1 : -1)}>{t('life.dec.choose')}</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
