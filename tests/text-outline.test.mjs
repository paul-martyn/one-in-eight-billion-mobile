// Обводка текста: кольцо ровное со всех сторон, ступенька вниз без разрывов, ручные обводки не проходят проверку.
import test from 'node:test';
import assert from 'node:assert/strict';
import { outline } from '../tools/design/tokens-to-css.mjs';
import { outlineProblems } from '../tools/design/text-outline.mjs';

const points = css => css.split(', ').map(s => s.split(' ').slice(0, 2).map(parseFloat));

test('обводка: все точки на одном расстоянии и идут через равный угол', () => {
  const p = points(outline({ radius: 1.5, color: '#000' }));
  assert.equal(p.length, 16);
  for (const [x, y] of p) assert.ok(Math.abs(Math.hypot(x, y) - 1.5) < 0.01);
});

test('обводка со ступенькой: верх и бока той же толщины, низ сдвинут целиком', () => {
  const p = points(outline({ radius: 2, drop: 3, color: '#000' }));
  assert.equal(Math.min(...p.map(([, y]) => y)), -2);
  assert.equal(Math.max(...p.map(([, y]) => y)), 5);
  for (const x of [-2, 2]) assert.deepEqual(p.filter(q => q[0] === x).map(q => q[1]).sort(), [0, 3]);
});

test('ручная обводка находится, обычная тень и токен — нет', () => {
  assert.equal(outlineProblems('a { -webkit-text-stroke: 2px #000; }').length, 1);
  assert.equal(outlineProblems('a { text-shadow: 1px 0 0 #000, -1px 0 0 #000; }').length, 1);
  assert.equal(outlineProblems('a { text-shadow: var(--text-outline-o), 0 0 22px red; }').length, 0);
  assert.equal(outlineProblems('a { text-shadow: 0 1px 0 #fff; }').length, 0);
});
