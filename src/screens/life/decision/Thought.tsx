// Общая мысль: все ответы строками в одном пузыре над героем, от головы к пузырю идут точки. Выбор в два действия:
// по нажатию остальные строки гаснут, выбранная едет наверх пузыря и раскрывается условиями и кнопками «Назад» и
// «Выбрать». У питомца второй шаг — имя. Недоступный ответ раскрывается причиной, выбрать его нельзя.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { t } from '../../../i18n';
import type { AnswerVM } from '../../../adapters/vm/answers';
import type { DecisionExtraVM } from '../../../adapters/vm/life';
import type { PersonLook } from '../../../adapters/vm/appearance';
import { useBack } from '../../../flow/useBack';
import { useFrame } from '../../../ui/frame/Frame';
import { PersonFigure } from '../../../ui/people/PersonArt';
import { BODY_BOX } from '../../../ui/peeps/peeps';
import { DiceArt, isPet, PetArt } from './art';
import { tallOf } from './hero';
import { capital, Effects, hasMore, Row } from './parts';

/** Шаги подгонки, если тесно: высота строки, рост героя, поле под ним, мелкий ли шрифт. Текст всегда целиком. */
const FIT: readonly (readonly [row: number, hero: number, foot: number, small: boolean])[] = [
  [56, 150, 56, false], [50, 150, 56, false], [46, 146, 48, false], [42, 136, 40, false], [39, 124, 32, false],
  [38, 112, 26, false], [36, 100, 20, true], [34, 84, 16, true],
];
/** На высоком экране герой стоит выше: на столько от каждой единицы высоты сверх LOW, но не больше RAISE. */
const LOW = 640, LIFT = 0.3, RAISE = 64;
/** Наименьший отступ от текста до пузыря, расстояние от головы до пузыря (всегда одно) и высота раскрытого ответа (с именем питомца — выше). */
const AIR = 16, TRAIL = 44, DEEP = 196, DEEP_NAME = 268;
const MOVE: KeyframeAnimationOptions = { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' };
/** Возврат к списку: условия уже погасли, строка мягко едет на своё место, остальные проявляются вслед за ней. */
const BACK: KeyframeAnimationOptions = { duration: 340, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'both' };
/** Второе касание сразу после раскрытия — это всё ещё первое. */
const GUARD_MS = 200;

/** Заголовок без пояснений крупнее во столько раз; поле пузыря по бокам. */
const ALONE = 1.25, EDGE = 22;

type Open = { a: AnswerVM; top: number; left: number; height: number; at: number };

export function Thought({ root, answers, nameInput, look, reduced, ready, onChoose, fallback }: {
  root: RefObject<HTMLDivElement | null>;
  answers: AnswerVM[]; nameInput: DecisionExtraVM['nameInput']; look: PersonLook | null; reduced: boolean;
  ready: () => boolean; onChoose: (k: string, note: string) => void;
  fallback: ReactNode;
}) {
  const { H, bottom } = useFrame();
  const bubble = useRef<HTMLDivElement | null>(null);
  const detail = useRef<HTMLDivElement | null>(null);
  const trail = useRef<HTMLDivElement | null>(null);
  const figure = useRef<HTMLDivElement | null>(null);
  /** Видимый рост героя, поле под ним и высота рамки его рисунка. */
  const [stand, setStand] = useState({ hero: FIT[0]![1], feet: FIT[0]![2], box: FIT[0]![1] });
  /** Верх пузыря, его высота и предел: нужны раскрытию. */
  const place = useRef({ top: 0, height: 0, max: 0 });
  const [open, setOpen] = useState<Open | null>(null);
  const [name, setName] = useState('');
  /** Откуда приехала строка раскрытого ответа — туда же она и возвращается. */
  const shift = useRef('none');
  const folding = useRef(false);
  const plain = !answers.some(a => a.value);

  const fit = useCallback(() => {
    const el = root.current, b = bubble.current, q = el?.querySelector<HTMLElement>('.dc-q');
    if (!el || !b || !q) return;
    const deepest = nameInput ? DEEP_NAME : answers.some(hasMore) ? DEEP : 0;
    b.style.height = '';
    const [row0, hero0, foot0] = FIT[0]!;
    const raised = foot0 + Math.round(Math.max(0, Math.min(RAISE, (H - LOW) * LIFT)));
    for (const [row, hero, foot, small] of [[row0, hero0, raised, false] as const, ...FIT]) {
      const last = row === 34, feet = foot + bottom, head = H - feet - hero;
      el.style.setProperty('--row', `${row}px`);
      el.dataset.fit = small ? 'small' : row < 46 ? 'tight' : '';
      b.style.maxHeight = last ? `${head - q.offsetTop - q.offsetHeight - AIR - TRAIL}px` : '';
      const text = q.offsetTop + q.offsetHeight, h = b.offsetHeight, max = head - text - AIR - TRAIL;
      if (!last && Math.max(h, deepest) > max) continue;
      // Низ пузыря всегда на одном расстоянии от головы: длинный список и раскрытый ответ растут вверх.
      const top = head - TRAIL - h;
      place.current = { top, height: h, max: Math.max(max, h) };
      b.style.top = `${top}px`;
      const box = (hero * BODY_BOX.h) / tallOf(figure.current);
      setStand(s => (s.hero === hero && s.feet === feet && s.box === box ? s : { hero, feet, box }));
      setTrail(trail.current, H - head);
      break;
    }
  }, [root, answers, nameInput, look, H, bottom]);

  useLayoutEffect(() => { if (!open) fit(); }, [fit, open]);
  // Шрифт мог догрузиться после первого расчёта.
  useEffect(() => { let on = true; document.fonts?.ready.then(() => { if (on && !detail.current) fit(); }); return () => { on = false; }; }, [fit]);

  // Раскрытие: пузырь растёт до нужной высоты, строка едет наверх, под ней появляются условия и кнопки.
  useLayoutEffect(() => {
    const b = bubble.current, d = detail.current;
    if (!open || !b || !d) return;
    const { top, height, max } = place.current;
    b.style.maxHeight = '';
    const next = Math.min(max, Math.max(height, d.offsetHeight + 4));
    const up = next - height;
    b.style.height = `${next}px`;
    b.style.top = `${top - up}px`;
    d.style.height = `${next - 4}px`;
    const [main, acts] = d.children as HTMLCollectionOf<HTMLElement>;
    const [head, body] = main!.children as HTMLCollectionOf<HTMLElement>;
    // Кроме заголовка показать нечего — он встаёт в середину и подрастает, насколько хватает ширины.
    const grow = body ? 1 : Math.min(ALONE, (head!.clientWidth - 2 * EDGE) / textWidth(head!));
    head!.style.scale = grow > 1 ? String(grow) : '';
    // offsetLeft и offsetTop не знают о transform, поэтому расчёт верен и посреди движения.
    const x = open.left - head!.querySelector<HTMLElement>('.dc-label')!.offsetLeft;
    const from = shift.current = `translate(${x}px, ${open.top - (head!.offsetTop - main!.offsetTop)}px)`;
    if (reduced) return;
    if (next !== height) b.animate([{ height: `${height}px`, top: `${top}px` }, { height: `${next}px`, top: `${top - up}px` }], MOVE);
    head!.animate([{ transform: from, scale: '1' }, { transform: 'none', scale: String(Math.max(1, grow)) }], MOVE);
    body?.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { ...MOVE, delay: 70 });
    acts?.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { ...MOVE, delay: 100 });
  }, [open, reduced]);

  const unfold = (a: AnswerVM, el: HTMLElement) => {
    if (open || !ready()) return;
    setName('');
    // Место строки — от верха первой строки списка: у раскрытого ответа такое же поле сверху.
    const list = el.parentElement!;
    setOpen({ a, top: el.offsetTop - list.offsetTop - list.scrollTop, left: el.querySelector<HTMLElement>('.dc-label')!.offsetLeft, height: el.offsetHeight, at: performance.now() });
  };
  const fold = () => {
    const b = bubble.current, d = detail.current;
    if (!open || !b || !d || folding.current || performance.now() - open.at < GUARD_MS) return;
    // Пузырь остаётся на месте списка, пока React убирает раскрытый ответ: иначе на кадр он вернулся бы к раскрытому размеру.
    const done = () => {
      Object.assign(b.style, { height: `${place.current.height}px`, top: `${place.current.top}px` });
      b.getAnimations().forEach(x => x.cancel());
      folding.current = false;
      flushSync(() => setOpen(null));
    };
    if (reduced) return done();
    folding.current = true;
    d.classList.add('is-out');
    b.classList.remove('is-open');
    const { top, height } = place.current;
    b.animate([{ height: `${b.offsetHeight}px`, top: `${b.offsetTop}px` }, { height: `${height}px`, top: `${top}px` }], BACK);
    const head = d.querySelector<HTMLElement>('.dc-det__head');
    const run = head?.animate([{ transform: 'none', scale: head.style.scale || '1' }, { transform: shift.current, scale: '1' }], BACK);
    if (!run) return done();
    run.onfinish = done;
  };
  useBack(fold, { layer: 'dialog', enabled: !!open });

  const naming = !!open && !!nameInput && isPet(open.a.k);
  const choose = () => {
    if (!open || folding.current || open.a.locked || !ready() || performance.now() - open.at < GUARD_MS) return;
    if (naming && !name.trim()) return;
    onChoose(open.a.k, naming ? name.trim() : '');
  };
  const roll = () => {
    const names = t('life.dec.petNames').split(',').map(n => n.trim()).filter(n => n && n !== name && n.length <= nameInput!.max);
    // Имя для поля ввода, не игровой бросок: ГСЧ игры не тратится.
    setName(names[Math.floor(Math.random() * names.length)] ?? name);
  };

  return (
    <>
      {open ? <div className="dc-outside" onClick={fold} aria-hidden="true" /> : null}
      <div ref={figure} className={`dc-hero${reduced ? '' : ' is-alive'}`} style={{ bottom: stand.feet }} aria-hidden="true">
        <i style={{ width: stand.hero * 0.48 }} />
        <PersonFigure look={look} height={stand.box} fallback={fallback} />
      </div>
      <div ref={trail} className="dc-trail" aria-hidden="true"><i /><i /></div>
      <div ref={bubble} className={`dc-thought${plain ? ' is-plain' : ''}${open ? ' is-open' : ''}`}>
        <div className="dc-list" inert={open ? true : undefined}>
          {answers.map((a, i) => (
            <button
              key={a.k} type="button" data-k={a.k}
              className={`dc-row${a.locked ? ' is-locked' : ''}${open?.a.k === a.k ? ' is-chosen' : ''}`}
              style={{ '--i': i } as React.CSSProperties} aria-expanded={open?.a.k === a.k}
              onClick={e => unfold(a, e.currentTarget)}
            ><Row a={a} /></button>
          ))}
        </div>
        {open ? (
          <div ref={detail} className={`dc-det${naming ? ' is-naming' : ''}${!naming && !open.a.value && !(hasMore(open.a) || open.a.locked) ? ' is-alone' : ''}`}>
            <div className="dc-det__main">
            <div className="dc-row dc-det__head" style={{ height: open.height }}><Row a={open.a} /></div>
            {naming || (hasMore(open.a) || open.a.locked) ? <div className="dc-det__body">
              {naming ? (
                <>
                  <div className="dc-photo"><span className="dc-pet"><PetArt k={open.a.k} size={84} /></span></div>
                  <form className="dc-name" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
                    <input
                      value={name} maxLength={nameInput!.max} autoComplete="off" autoCapitalize="words" enterKeyHint="done"
                      aria-label={t('life.dec.nameLabel')} placeholder={t('life.dec.nameLabel')} onChange={e => setName(e.target.value)}
                    />
                    <button type="button" className="dc-dice" aria-label={t('life.dec.randomName')} onClick={roll}><DiceArt size={46} /></button>
                  </form>
                </>
              ) : (
                <Notes a={open.a} />
              )}
            </div> : null}
            </div>
            <div className="dc-acts">
              <button type="button" className="dc-back" onClick={fold}>{t('life.dec.back')}</button>
              {open.a.locked ? null : (
                <button type="button" className="dc-yes" disabled={naming && !name.trim()} onClick={choose}>
                  {t(naming ? 'life.dec.adopt' : 'life.dec.choose')}
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}

/** Ширина содержимого строки: подпись и величина. */
function textWidth(row: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(row);
  const zoom = row.getBoundingClientRect().width / row.offsetWidth || 1;
  return row.querySelector('.dc-val, .dc-chance') ? row.clientWidth : range.getBoundingClientRect().width / zoom;
}

function Notes({ a }: { a: AnswerVM }) {
  const notes = a.notes.length ? a.notes : a.locked ? [t('life.dec.locked')] : [];
  return (
    <>
      <Effects a={a} />
      {notes.length ? <ul className="dc-notes">{notes.map((n, i) => <li key={i}>{capital(n)}</li>)}</ul> : null}
    </>
  );
}

/** Две точки между головой и мыслью, по возрастанию. */
function setTrail(box: HTMLElement | null, head: number): void {
  if (!box) return;
  const sizes = [9, 14];
  const space = (TRAIL - 9 - 14) / 3;
  let y = space;
  [...box.children].forEach((el, i) => {
    const s = sizes[i]!;
    Object.assign((el as HTMLElement).style, { width: `${s}px`, height: `${s}px`, bottom: `${head + y}px`, marginLeft: `${4 + i * 8}px` });
    y += s + space;
  });
}
