// Ответы открытого решения для экрана: одна величина (деньги, доходность или шанс) показывается рядом с подписью, а
// остальные условия — строками в раскрытом ответе. Числа не считаются и не меняются: пояснение варианта (view.sub)
// приходит из ядра готовым текстом на языке игры, здесь оно только разбирается. Не разобралось — остаётся текстом.

export type AnswerValue =
  /** dir: 1 — приход, −1 — трата, 0 — просто сумма. */
  | { type: 'money'; text: string; dir: 1 | -1 | 0; per: 'year' | 'month' | null }
  | { type: 'percent'; text: string }
  | { type: 'chance'; level: 1 | 2 | 3 };

/** Что ответ даёт показателю: число, если ядро его назвало, иначе только направление. */
export type AnswerFx = { k: 'hl' | 'h' | 'sm' | 'so'; up: boolean; n: number | null };

export type AnswerVM = {
  k: string;
  label: string;
  value: AnswerValue | null;
  /** Показатели, которые ответ меняет: значками, как в журнале. */
  fx: AnswerFx[];
  /** Показатели, которые ответ меняет понемногу каждый год (увлечения). */
  later: AnswerFx[];
  /** Условия, которых не видно в самой строке. */
  notes: string[];
  locked: boolean;
};

const S = '[\\s\\u00a0\\u202f]';
const ABOUT = `(?:(?:около|about|etwa|unos|alrededor de|environ)${S}+)?`;
const COST = `(?:(?:стоит|costs?|kostet|cuesta|coût${S}*:)${S}+)?`;
const YEAR = 'в год|a year|im Jahr|pro Jahr|al año|par an';
const MONTH = 'в месяц|a month|im Monat|al mes|par mois';
/** «Около 605 ₽ в год», «Costs about $591», «Etwa 236 € im Jahr pro Kind». */
const COST_RE = new RegExp(`^${COST}${ABOUT}(\\D{0,4}\\d.*?)(?:${S}+(${YEAR}))?(?:${S}+(${MONTH}))?(${S}+(?:на ребёнка|per child|pro Kind|por hijo|et par enfant))?$`, 'i');
/** Заработок: «8 758 ₽ в месяц по ценам России». */
const PAY_RE = new RegExp(`^${ABOUT}(\\D{0,4}\\d.*?)${S}+(?:${MONTH})(?:${S}.*)?$`, 'i');
/** Та же зарплата в долларах по паритету — вторая запись той же суммы. */
const PARITY_RE = /\b(?:PP[PA]|KKP)\b/;
const PERCENT_RE = new RegExp(`(\\d[\\d.,]*(?:${S}?(?:[-–]|à)${S}?\\d[\\d.,]*)?)${S}?%`);
const CHANCE_RE = new RegExp(`(?:шанс|chance|posibilidad)[^:]*:${S}*(.+)$`, 'i');

const STAT_WORDS: Record<AnswerFx['k'], string> = {
  hl: 'здоровье|health|gesundheit|salud|santé',
  h: 'счастье|happiness|glück|felicidad|bonheur',
  sm: 'знания|knowledge|wissen|conocimientos?|savoir',
  so: 'отношения|relationships?|relations|beziehungen|relaciones',
};
const ANY_STAT = Object.values(STAT_WORDS).join('|');
/** «Отношения +4», «Счастье↑», «Здоровье·Счастье↓» — с начала строки. */
const FX_RE = new RegExp(`^[\\s,]*(${ANY_STAT})(?:·(${ANY_STAT}))?${S}*([+−-]${S}?\\d+|[+−↑↓-])(?=$|[\\s,])`, 'i');
/** Другая величина со стрелкой в том же ряду: «Доход↓ Здоровье↑». */
const OTHER_RE = /^[^↑↓]*[↑↓](?=$|[\s,])/;
const statOf = (word: string) => (Object.keys(STAT_WORDS) as AnswerFx['k'][]).find(k => new RegExp(`^(?:${STAT_WORDS[k]})$`, 'i').test(word))!;

/** Показатели из одного условия и то, что осталось словами. Показатель внутри фразы («если ездить, здоровье ↑») не вынимается. */
export function statFacts(part: string): { fx: AnswerFx[]; rest: string } {
  const fx: AnswerFx[] = [];
  let rest = '', tail = part;
  while (tail) {
    const m = tail.match(FX_RE);
    if (m) {
      const digits = m[3]!.replace(/\D/g, ''), up = /[+↑]/.test(m[3]!);
      for (const word of [m[1], m[2]]) if (word) fx.push({ k: statOf(word), up, n: digits ? Number(digits) : null });
      tail = tail.slice(m[0].length);
      continue;
    }
    const other = tail.match(OTHER_RE)?.[0] ?? tail;
    rest += other;
    tail = tail.slice(other.length);
  }
  return { fx, rest: rest.replace(/^[\s,]+/, '').trim() };
}

/** Решения, где сумма — заработок, а не трата. */
const isPay = (id: string, k: string) => id === 'job' || id === 'jobchange' || (id === 'mandret' && k === 'rehire');

/** Знак валюты из суммы, записанной ядром: «63 000 ₽» → «₽», «$700» → «$». */
export function currencyMark(sample: string): string {
  const s = sample.trim().replace(/^[-−]/, '');
  return (s.match(/^\D+/)?.[0] ?? s.match(/[^\d.,\s][^\d]*$/)?.[0] ?? '').trim();
}

/** Сумма целиком: число с валютой и, может быть, «тыс.» или «млн»; у диапазона валюта пишется один раз. */
function money(text: string, mark: string): string | null {
  const s = text.trim();
  if (!mark || !(s.startsWith(mark) || s.endsWith(mark))) return null;
  if (s.endsWith(mark)) {
    const [a, b, more] = s.split('–');
    if (a && b && more === undefined && a.trim().endsWith(mark)) return `${a.trim().slice(0, -mark.length).trim()}–${b.trim()}`;
  }
  return s;
}

/** Разбор пояснения варианта. id и k — решение и ключ варианта, mark — знак валюты игры. */
export function answerFacts(id: string, k: string, sub: string, mark: string): Pick<AnswerVM, 'value' | 'fx' | 'notes'> {
  const notes: string[] = [], fx: AnswerFx[] = [];
  let sum: AnswerValue | null = null, percent: AnswerValue | null = null, chance: AnswerValue | null = null;
  for (const part of sub.split(' · ').map(p => p.trim()).filter(Boolean)) {
    if (isPay(id, k)) {
      if (PARITY_RE.test(part)) continue;
      const m: RegExpMatchArray | null = sum ? null : part.match(PAY_RE);
      const text: string | null = m && money(m[1]!, mark);
      if (text) { sum = { type: 'money', text, dir: 1, per: 'month' }; continue; }
    } else if (!sum) {
      const m: RegExpMatchArray | null = part.match(COST_RE);
      const text: string | null = m && money(m[1]!, mark);
      if (m && text) {
        // Заём — не трата: сумма без знака.
        sum = { type: 'money', text, dir: k === 'loan' ? 0 : -1, per: m[2] ? 'year' : m[3] ? 'month' : null };
        if (m[4]) notes.push(part);
        continue;
      }
    }
    const stats = statFacts(part);
    if (stats.fx.length) {
      fx.push(...stats.fx);
      if (stats.rest) notes.push(stats.rest);
      continue;
    }
    if (id === 'invest' && !percent) {
      const m = part.match(PERCENT_RE);
      if (m) percent = { type: 'percent', text: m[1]!.replace(/\s*(?:-|à)\s*/, '–') };
    }
    if (!chance) {
      const w = part.match(CHANCE_RE)?.[1];
      if (w) chance = { type: 'chance', level: /высок|high|hoch|alt|élev/i.test(w) ? 3 : /низк|low|niedrig|baj|faible/i.test(w) ? 1 : 2 };
    }
    notes.push(part);
  }
  return { value: sum ?? percent ?? chance, fx, notes };
}
