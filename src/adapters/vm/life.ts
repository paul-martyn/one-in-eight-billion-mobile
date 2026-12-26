// Данные экрана жизни, которых нет в снимке адаптера. Только чтение: функции
// оригинала вызываются в песочнице useCoreView (копия S, отдельный RNG).
// Формул и правил здесь нет — только тексты и порядок, как их показывал
// старый интерфейс (номера строк — game.en.js эталона 0.8.98).
import type { Top } from '../commands';
import { plain } from '../text.ts';
import { answerEffects } from './answerEffects.ts';
import { splitNote } from './decisionNote.ts';
import { answerFacts, currencyMark, type AnswerVM } from './answers.ts';

/** Перевод строки оригинала функцией L (1367): шаблон без подстановок. */
function tr(T: Top, korean: string): string {
  if (typeof T.L !== 'function') return '';
  const out = plain(T.L(Object.assign([korean], { raw: [korean] })));
  // Нет перевода — L возвращает исходную корейскую строку; такую строку не показываем.
  return /[가-힣]/.test(out) ? '' : out;
}

export type DecisionExtraVM = {
  /** Id открытого решения (сверяется с life.pending.id). */
  id: string;
  /** Текст ситуации без пояснения и само пояснение — сноской под ним. */
  body: string;
  note: string;
  /** Возраст членов семьи, упомянутых в тексте (decFa, 203083). */
  famLine: string;
  /** Ответы в порядке decChoicesHTML (203092-203113) одним списком: варианты групп идут подряд, недоступные — в конце. */
  answers: AnswerVM[];
  /** Поле имени питомца (view.name, 203133): текст уходит в choose как note. */
  nameInput: { placeholder: string; max: number } | null;
};

/** Дополнение к life.pending: ответы с разобранными условиями, недоступные варианты, поле имени. */
export function decisionExtra(T: Top): DecisionExtraVM | null {
  const pd = T.S?.pending;
  if (!pd || !pd.view) return null;
  const v = pd.view;
  const id = String(pd.id ?? '');
  let famLine = '';
  try {
    famLine = typeof T.decFa === 'function' ? plain(T.decFa(v)) : '';
  } catch {
    famLine = '';
  }
  // Знак валюты — из суммы, записанной самим ядром (небольшой, чтобы без «тыс.» и «млн»).
  const mark = typeof T.wonStr === 'function' ? currencyMark(plain(T.wonStr(10))) : '';
  const choices: Record<string, unknown>[] = Array.isArray(v.choices) ? v.choices : [];
  const answers: AnswerVM[] = [];
  const seen = new Set<string>();
  const put = (c: Record<string, unknown>, label: string) => {
    const k = String(c.k);
    const facts = answerFacts(id, k, plain(c.sub), mark);
    answers.push({ k, label, ...facts, ...answerEffects(T, id, k, facts.fx), locked: false });
  };
  for (const c of choices) {
    if (!c.g) { put(c, plain(c.label)); continue; }
    const g = String(c.g);
    if (seen.has(g)) continue;
    seen.add(g);
    // Вариант группы без её названия непонятен («Клара» — кому дом?), поэтому название стоит перед ним.
    for (const s of choices) if (s.g === c.g) put(s, c.gl ? `${plain(c.gl)}: ${plain(s.chip || s.label)}` : plain(s.chip || s.label));
  }
  (Array.isArray(v.locked) ? v.locked : []).forEach((l: Record<string, unknown>, i: number) => {
    const sub = plain(l.sub);
    answers.push({ k: `locked:${i}`, label: plain(l.label), value: null, fx: [], later: [], notes: sub ? [sub] : [], locked: true });
  });
  const nameInput = v.name && typeof v.name === 'object' ? { placeholder: plain(v.name.ph), max: Number(v.name.max) || 12 } : null;
  return { id, ...splitNote(T, id, plain(v.body)), famLine, answers, nameInput };
}

export type LifeNoticeTexts = {
  /** «'Next decision' has stopped so you can see it.» */
  ffStopped: string;
  kidLost: string;
  bigDx: string;
  kidDx: string;
  jobLost: string;
  businessClosed: string;
  focusPause: string;
};

/** Тексты всплывающих сообщений оригинала (frame0 207845-207907, HOOK.year 210177-210183). */
export function lifeNoticeTexts(T: Top): LifeNoticeTexts {
  const sp = T.L_CJK ? '' : ' ';
  const stop = tr(T, "'다음 결정까지'를 멈췄어요.");
  const join = (a: string, b: string) => (a && b ? a + sp + b : '');
  const both = (a: string, b: string) => (a && b ? a + ' ' + b : '');
  const lookingTail = tr(T, '새 일을 찾는 동안은 벌이가 줄어요.');
  return {
    ffStopped: stop,
    kidLost: tr(T, "자녀를 먼저 떠나보낸 해예요. '다음 결정까지'를 멈췄어요."),
    bigDx: tr(T, "큰 병을 진단받은 해예요. '다음 결정까지'를 멈췄어요."),
    kidDx: join(tr(T, '아이가 진단을 받은 해예요.'), stop),
    // Здесь оригинал соединяет пробелом при любом языке (207884-207889).
    jobLost: both(tr(T, '일이 끊긴 해예요.'), lookingTail),
    businessClosed: both(tr(T, '사업을 접은 해예요.'), lookingTail),
    focusPause: tr(T, '올해를 어디에 쓸지 고른 뒤 계속하세요.'),
  };
}
