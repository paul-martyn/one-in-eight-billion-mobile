// Перемены в семье на сцене «Жизни»: кто исчез, повзрослел и появился (src/ui/people/familyChange.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { familyChange, uniqueKeys } from '../src/ui/people/familyChange.ts';

const person = (key, years, sex = 'f', extra = {}) => ({ key, me: key === 'me', look: { years, sex, ...extra } });
/** Рисунок меняется в 2, 12 и 18 лет; лицо игрока — от счастья. */
const drawing = l => `${l.sex}${[2, 12, 18].filter(a => l.years >= a).length}${l.state ? (l.state.h < 40 ? 'sad' : 'ok') : ''}`;
const keys = list => list.map(m => m.key);
const run = (a, b) => { const c = familyChange(a, b, drawing); return { left: keys(c.left), aged: keys(c.aged), joined: keys(c.joined), next: keys(c.next) }; };

test('a quiet year changes nothing, a new band is ageing', () => {
  const none = { left: [], aged: [], joined: [], next: ['me', 'mom'] };
  assert.deepEqual(run([person('me', 5), person('mom', 30)], [person('me', 6), person('mom', 31)]), none);
  assert.deepEqual(run([person('me', 11), person('mom', 36)], [person('me', 12), person('mom', 37)]), { ...none, aged: ['me'] });
});

test('a mood alone is not ageing', () => {
  const a = [person('me', 5, 'f', { state: { h: 80, hl: 80 } })];
  assert.deepEqual(run(a, [person('me', 5, 'f', { state: { h: 10, hl: 80 } })]).aged, []);
  assert.deepEqual(run(a, [person('me', 12, 'f', { state: { h: 10, hl: 80 } })]).aged, ['me']);
});

test('leaving, ageing and arriving in one moment are told apart', () => {
  const c = run([person('me', 17), person('mom', 45), person('sib|3|f', 20)], [person('me', 18), person('pt|Ann', 20)]);
  assert.deepEqual(c, { left: ['mom', 'sib|3|f'], aged: ['me'], joined: ['pt|Ann'], next: ['me', 'pt|Ann'] });
});

test('a partner who changes the surname stays the same person', () => {
  const c = run([person('me', 30), person('pt|Ann Lee', 30)], [person('me', 31), person('pt|Ann Fox', 31)]);
  assert.deepEqual(c, { left: [], aged: [], joined: [], next: ['me', 'pt|Ann Lee'] });
});

test('another partner of a different age is another person', () => {
  const c = run([person('me', 30), person('pt|Ann', 30)], [person('me', 30), person('pt|Eve', 38)]);
  assert.deepEqual([c.left, c.joined], [['pt|Ann'], ['pt|Eve']]);
});

test('twins get keys of their own', () => {
  assert.deepEqual(keys(uniqueKeys([person('sib|-3|f', 0), person('sib|-3|f', 0)])), ['sib|-3|f', 'sib|-3|f#1']);
});
