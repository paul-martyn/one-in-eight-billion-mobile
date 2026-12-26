// Что ответ даёт показателям сразу. Пояснение варианта в ядре (view.sub) иногда называет не всё («Отношения↑», хотя уход
// за родителями стоит ещё и счастья) или говорит о том, что накопится за годы (увлечения). Игрок после выбора видит
// настоящие изменения, поэтому и в ответе показываются они. Числа — из apply() решений в src/engine, здесь ничего не
// считается; сверяет их с ядром tests/answer-effects.test.mjs. Решений со случайным исходом тут нет: у них остаётся
// пояснение ядра.
import type { AnswerFx } from './answers.ts';

type Top = Record<string, any>;
/** true — прибавится, но сколько, зависит от возраста и прежних знаний. */
type Now = Partial<Record<AnswerFx['k'], number | true>>;

const NOW: Record<string, Now> = {
  'school2|home': { sm: true, h: -3 },
  'city|go': { h: -2, so: -8 },
  'remit|send': { h: 3, so: 6 },
  'remit|no': { so: -3 },
  'pbiz|no': { so: -3 },
  'kidwant|yes': { h: 2, so: 3 },
  'kidwant|no': { so: -1 },
  'kidabroad|go': { h: -2, so: 2 },
  'kidabroad|stay': { so: -3 },
  'coachq|vol': { h: 4, so: 4 },
  'coachq|job': { h: 6 },
  'selfcode|learn': { hl: -1, h: -2, sm: true },
  'aiwork|learn': { h: -1, sm: true },
  'nomad|go': { h: 6 },
  'ordain|go': { h: 5, sm: true, so: 6 },
  'farmback|go': { hl: 4, h: 6, so: -3 },
  'oldhome|kid': { h: 4, so: 6 },
  'oldhome|kidab': { h: 3, so: 2 },
  'oldhome|care': { hl: 3, h: -3, so: -1 },
  'oldhome|carelet': { hl: 3, h: -3, so: -1 },
  'oldhome|own': { h: 1 },
  'adopt|yes': { h: 10, so: 6 },
  'erasmus|go': { h: 7, sm: true, so: 4 },
  'care|call': { h: -3, so: 3 },
  'care|sib': { so: -6 },
  'care|none': { so: -1 },
  'cosign|sign': { so: 3 },
  'cosign|help': { so: 1 },
  'cosign|no': { so: -3 },
  'kinask|give': { h: 2, so: 4 },
  'kinask|some': { so: 1 },
  'loan|family': { so: -6 },
  'dream|try': { h: 6 },
};

function now(T: Top, id: string, k: string): Now | null {
  if (id === 'hobby') return k === 'none' ? null : { h: 3 };
  if (id === 'care' && (k === 'near' || k === 'home')) {
    const far = !!T.S?.flags?.careFar;
    if (!far && Number(T.S?.dd?.lv) >= 2) return { h: -1, so: 4 };
    if (k === 'near') return { hl: -1, h: far ? -3 : -2, so: 5 };
    return { hl: -2, h: -3, so: 8 };
  }
  if (id === 'kinask' && k === 'no') {
    const p = typeof T.C === 'function' ? T.C()?.p : null;
    return p ? { h: -1, so: p === 'ssa' || p === 'sa' ? -5 : -3 } : null;
  }
  return NOW[`${id}|${k}`] ?? null;
}

/**
 * fx — что даётся сразу, later — что копится со временем. told — показатели из пояснения ядра: они остаются, когда
 * точных чисел нет.
 */
export function answerEffects(T: Top, id: string, k: string, told: AnswerFx[]): { fx: AnswerFx[]; later: AnswerFx[] } {
  const known = now(T, id, k);
  if (!known) return { fx: told, later: [] };
  const fx = (Object.entries(known) as [AnswerFx['k'], number | true][])
    .map(([stat, d]) => ({ k: stat, up: d === true || d > 0, n: d === true ? null : Math.abs(d) }));
  return { fx, later: id === 'hobby' ? told : [] };
}
