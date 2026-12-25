import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerFacts, currencyMark } from '../src/adapters/vm/answers.ts';

test('знак валюты берётся из суммы ядра', () => {
  for (const [sample, mark] of [['300\u00a0₽', '₽'], ['$10', '$'], ['US$10', 'US$'], ['9,90\u00a0€', '€'], ['-$10', '$']]) assert.equal(currencyMark(sample), mark);
});

test('трата, период и остальные условия — на пяти языках', () => {
  for (const [sub, mark, text, per, note] of [
    ['Около 8\u00a0452\u00a0₽ в год · 10-15 лет вместе', '₽', '8\u00a0452\u00a0₽', 'year', '10-15 лет вместе'],
    ['About $77 a year · 10-15 years together', '$', '$77', 'year', '10-15 years together'],
    ['Etwa 1,2\u00a0Mio.\u00a0€ · viele schließen wieder', '€', '1,2\u00a0Mio.\u00a0€', null, 'viele schließen wieder'],
    ['Alrededor de US$51 al año · 4-9 años juntos', 'US$', 'US$51', 'year', '4-9 años juntos'],
    ['Coût\u00a0: environ 414\u00a0€', '€', '414\u00a0€', null, undefined],
  ]) {
    const { value, notes } = answerFacts('petq', 'dog', sub, mark);
    assert.deepEqual(value, { type: 'money', text, dir: -1, per }, sub);
    assert.deepEqual(notes, note ? [note] : [], sub);
  }
});

test('заработок — приход в месяц, паритет не повторяется, заём без знака', () => {
  const pay = answerFacts('job', 'o0', '3\u00a0550\u00a0$ PPP в год · 8\u00a0758\u00a0₽ в месяц по ценам России · неформальная работа', '₽');
  assert.deepEqual(pay, { value: { type: 'money', text: '8\u00a0758\u00a0₽', dir: 1, per: 'month' }, fx: [], notes: ['неформальная работа'] });
  assert.equal(answerFacts('bizfund', 'loan', 'About $19K · if it fails, the debt stays', '$').value.dir, 0);
});

test('сумма внутри фразы не вырывается из неё', () => {
  for (const sub of ['Пенсия 54\u00a0600\u00a0₽ в месяц по ценам России', 'Долг около 376\u00a0200\u00a0₽', 'около 7,7\u00a0млн\u00a0₽ от продажи']) {
    assert.deepEqual(answerFacts('buy', 'x', sub, '₽'), { value: null, fx: [], notes: [sub] });
  }
  const perChild = answerFacts('kidschool', 'priv', 'About $333 a year per child', '$');
  assert.equal(perChild.value.text, '$333');
  assert.deepEqual(perChild.notes, ['About $333 a year per child']);
});

test('доходность и шанс', () => {
  assert.deepEqual(answerFacts('invest', 'cash', '1-1,5% в год за вычетом инфляции · почти без риска', '₽').value, { type: 'percent', text: '1–1,5' });
  for (const [word, level] of [['довольно низко', 1], ['примерно поровну', 2], ['довольно высоко', 3]]) {
    assert.deepEqual(answerFacts('college', 'uni', `Шанс на место: ${word}`, '₽').value, { type: 'chance', level });
  }
});

test('показатели — значками, остальное — словами, на пяти языках', () => {
  const up = (k, n = null) => ({ k, up: true, n }), down = (k, n = null) => ({ k, up: false, n });
  for (const [sub, fx, notes] of [
    ['Отношения +4', [up('so', 4)], []],
    ['Счастье +10 · Отношения +3', [up('h', 10), up('so', 3)], []],
    ['Счастье+ Здоровье− Отношения+', [up('h'), down('hl'), up('so')], []],
    ['Здоровье·Счастье↓', [down('hl'), down('h')], []],
    ['Доход↓ Здоровье↑ Счастье↑', [up('hl'), up('h')], ['Доход↓']],
    ['Счастье +, нужны деньги и время', [up('h')], ['нужны деньги и время']],
    ['Happiness+ Health+ Costs money', [up('h'), up('hl')], ['Costs money']],
    ['Relationships↑ · you may take on the debt', [up('so')], ['you may take on the debt']],
    ['Gesundheit·Glück↓', [down('hl'), down('h')], []],
    ['Ingresos↓ Salud↑ Felicidad↑', [up('hl'), up('h')], ['Ingresos↓']],
    ['Bonheur +5 · Risque d’accident de la route ↑', [up('h', 5)], ['Risque d’accident de la route ↑']],
    // Показатель внутри фразы или не изменение — остаётся текстом.
    ['если ездить, здоровье ↑', [], ['если ездить, здоровье ↑']],
    ['знания 39', [], ['знания 39']],
    ['Связи с семьёй↑ Достаток↓', [], ['Связи с семьёй↑ Достаток↓']],
  ]) {
    const got = answerFacts('x', 'y', sub, '₽');
    assert.deepEqual(got.fx, fx, sub);
    assert.deepEqual(got.notes, notes, sub);
  }
});
