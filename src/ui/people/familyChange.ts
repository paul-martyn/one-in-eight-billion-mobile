// Что изменилось в семье на сцене «Жизни» между двумя снимками: кто исчез, кто повзрослел, кто появился. Только
// сравнение, без рисования: движения — familyMoves.ts, порядок показа — useFamily.ts.
import type { PersonLook } from '../../adapters/vm/appearance';

/** Человек на сцене: key — постоянный ключ, far — дальний план (родители). */
export type FamilyMember = { key: string; look: PersonLook | null; me: boolean; far?: boolean };
export type FamilyChange<M extends FamilyMember> = {
  /** Новая семья; у тех, кто был на сцене, прежние ключи. */
  next: M[];
  left: M[];
  joined: M[];
  /** Чей рисунок изменился из-за возраста, а не из-за настроения. */
  aged: M[];
};

/** Тёзки-близнецы в семье: у каждого человека на сцене свой ключ. */
export function uniqueKeys<M extends { key: string }>(list: M[]): M[] {
  const seen = new Map<string, number>();
  return list.map(m => {
    const n = seen.get(m.key) ?? 0;
    seen.set(m.key, n + 1);
    return n ? { ...m, key: `${m.key}#${n}` } : m;
  });
}

const roleOf = (key: string) => key.split('|')[0];
/**
 * Тот же человек под новым именем: после свадьбы партнёр может взять фамилию игрока, а у новорождённого имя появляется
 * не сразу. Ключ при этом меняется, но никто не уходил и не приходил.
 */
const renamed = (a: FamilyMember, b: FamilyMember) =>
  !!a.look && !!b.look && roleOf(a.key) === roleOf(b.key) && a.look.sex === b.look.sex && Math.abs(a.look.years - b.look.years) <= 1;

/** drawing — рисунок человека; настроение влияет только на лицо игрока, поэтому сравнивается с прежним настроением. */
export function familyChange<M extends FamilyMember>(before: M[], after: M[], drawing: (look: PersonLook) => string): FamilyChange<M> {
  const old = new Map(before.map(m => [m.key, m]));
  const keys = new Set(after.map(m => m.key));
  const free = before.filter(m => !keys.has(m.key));
  const next = after.map(m => {
    if (old.has(m.key)) return m;
    const i = free.findIndex(f => renamed(f, m));
    return i < 0 ? m : { ...m, key: free.splice(i, 1)[0]!.key };
  });
  const aged = next.filter(m => {
    const was = old.get(m.key)?.look;
    if (!was || !m.look) return false;
    return drawing(was) !== drawing(was.state ? { ...m.look, state: was.state } : m.look);
  });
  return { next, left: free, joined: next.filter(m => !old.has(m.key)), aged };
}
