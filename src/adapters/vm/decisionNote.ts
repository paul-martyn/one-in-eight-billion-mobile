// Сноска под ситуацией: в тексте решения ядро пишет подряд и саму ситуацию, и пояснение к ней — как это устроено и к чему
// ведёт выбор («Ваш выбор склоняет темперамент…»). Здесь пояснение отделяется от ситуации; слова остаются как у ядра.
// В сноску идут правила, условия и последствия. Цены, накопления и вопрос остаются в основном тексте: по ним выбирают.
import type { Top } from '../commands';

/** Предложение шаблона: ключ строки в I18N_T ядра и номера предложений (с нуля); без номеров — весь шаблон. */
type Rule = readonly [key: string, ...at: number[]];

const VISA: readonly Rule[] = [
  ['tq0pyya1d4'], ['23mi8xh0v2h'], ['z490fyfhyb'], ['ru2bu6io93'], ['nrn4ol76sv'], ['1xvyml3l2uv'], ['21yvq87eq55'], ['1akb9r8gea8'], ['dv9t1s45z2'],
];

export const NOTE_RULES: Readonly<Record<string, readonly Rule[]>> = {
  temper: [['1v4rpgswo9m']], // выбор склоняет темперамент
  schquit: [['14fi21zbpyp']], // экзамен на эквивалент аттестата
  studyto: [['t7znonev93', 1]], // что покрывает стипендия
  service: [['1ffb09wovru', 1], ['ijjrqax0ol', 1]], // срок службы
  nco: [['26jhlsskmb8', 1, 2]], // что будет после приёма
  job: [['23jxfpkzgxa'], ['17z0m9grsv1']], // выбор работы в этом возрасте; наставник
  wedname: [['208ayymwre7'], ['25yzyl2ayh1']], // чью фамилию можно взять
  wedback: [['1i4oofujc8r', 1], ['1su8iz5vbaz', 1]], // как сохранить фамилию
  adopt: [['1it60uf0ovy', 2]], // кафала
  lotto: [['1bcbq0vrowt', 1], ['1dxgowy59u', 1]], // шанс джекпота
  retabroad: [['qjkvmbvhqh', 1], ['2emam0tq5km', 1]], // пенсия приходит везде
  abroad: VISA,
  party: [['srvpt34dwm', 1]], // что даёт членство
  remit: [['9k41dfa4ef', 1]], // доля посредника
  buy: [['5gnxyydg3c', 1], ['19pu2a4z6o0', 1], ['1bnmmxvbip8']], // удобство и риск аварии; дом для жизни
  major: [['bhsz8tdme9'], ['18qrzp50fts'], ['1y96sxyxb6k'], ['7kau3ej5', 1], ['107iwz4c3j9', 1]], // творческий экзамен; первая работа
  kidwed: [['1jxe8ukrhh7']], // кто платит за свадьбу
  phd: [['8fzvx5uk4n', 2], ['1vt3t9m4tw', 2]], // профессорами становятся немногие
  vocation: [['18928q5pp7m'], ['1k14hou3e96']], // брак
  rankup: [['28hr62dr5b5', 1], ['160qwhkq78b', 1]], // что изменит повышение
  bizscale: [['1go6tmke3wf', 2]], // доли и риск
  growup: [['rad6zkai8x', 2], ['21kqucppg6d', 2]], // если не получится
  protry: [['1u5t46qyze6', 1]],
  softry: [['17ie2i7ag7h', 1, 2]],
  agenttry: [['qmv5rx2yvm', 1]],
  idolaud: [['2b1e074n1kl']],
  boardtry: [['132pf8wzj3q', 1], ['1rhz4pneflx', 1]],
  gametry: [['ah9l2057s2', 1]],
  apprent: [['d450dp71a4', 1]],
  selfcode: [['1xegc4psua2', 1]],
  ordain: [['wfxm2r43qy', 1]], // сколько живут в храме
  mandret: [['ip90x0g7q8']],
  retire: [['12ibzr3593i']], // почему пенсия меньше
  defect: [['1uzwggwy058', 0]], // если поймают
  adsearch: [['ez98f7a5r5']],
  cosign: [['icfnop395d', 1]], // платить придётся вам
  dreamtry: [['1xaeec1oqrs'], ['2fojynlgieh', 1]],
  faithwed: [['njdewq6x7p', 1], ['ba4fu7jg3x', 1]],
  invest: [['2aeiauz0c5s', 2], ['29yvrl5rpl3']], // где изменить потом
  will: [['1o8rcpzxvu8', 2]], // без завещания
};

/** Здесь ситуация — только первое предложение («Вы живёте в … уже … лет»), дальше одни условия. */
const FIRST_ONLY = new Set(['prq', 'natq']);

/** Предложения вместе с пробелами после них. */
export const sentences = (s: string): string[] => s.match(/[^]+?(?:[.!?…]["'»”’)]*(?:\s+|$)|$)/g) ?? [];

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** Постоянные куски шаблона: без подстановок, форм слова и чисел (их ядро пишет по-своему). */
const pieces = (raw: string) => norm(raw.replace(/\{\{.*?\}\}|\(\(.*?\)\)|\{\d+\}(?:#[^\s.,;:!?)]+)?|\d+(?:[.,]\d+)*/g, '\u0001')).split('\u0001');

/** Предложение — это предложение шаблона: то же начало и самый длинный постоянный кусок. */
function same(sentence: string, raw: string): boolean {
  const s = norm(sentence), parts = pieces(raw);
  const main = parts.reduce((a, b) => (b.trim().length > a.trim().length ? b : a), '').trim();
  return main.length >= 8 && s.startsWith((parts[0] ?? '').trim()) && s.includes(main);
}

/** Делит текст решения на ситуацию и сноску. Нет пояснения — сноска пустая. */
export function splitNote(T: Top, id: string, body: string): { body: string; note: string } {
  const all = sentences(body);
  let isNote: (s: string, i: number) => boolean;
  if (FIRST_ONLY.has(id)) isNote = (_, i) => i > 0;
  else {
    const texts = T.I18N_T as Record<string, string> | undefined;
    const raws = (NOTE_RULES[id] ?? []).flatMap(([key, ...at]) => {
      const list = sentences(texts?.[key]?.trim() ?? '');
      return at.length ? at.map(i => list[i] ?? '').filter(Boolean) : list;
    });
    if (!raws.length) return { body, note: '' };
    isNote = s => raws.some(r => same(s, r));
  }
  const note = all.filter(isNote).join('').trim();
  const rest = all.filter((s, i) => !isNote(s, i)).join('').trim();
  // Одно пояснение без ситуации остаётся основным текстом.
  return note && rest ? { body: rest, note } : { body, note: '' };
}
