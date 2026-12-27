// Порядок карт в ряду: слой зависит только от места, раскрытая карта поверх всех. В браузере: npm run check:cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = new URL('../src/', import.meta.url);
const read = file => fs.readFileSync(new URL(file, src), 'utf8');
const files = fs.readdirSync(src, { recursive: true }).map(f => f.replaceAll('\\', '/'));

test('слой карты считается из места в ряду и раскрытости, экраны его не задают', () => {
  const layer = read('screens/life/tabs/acts/actsLayout.ts').match(/layerOf = \(i: number, on: boolean\) => (.+);/)?.[1];
  assert.ok(layer, 'layerOf принимает только место и раскрытость');
  const layerOf = new Function('i', 'on', `return ${layer}`);
  for (let i = 0; i < 12; i++) {
    assert.ok(layerOf(i + 1, false) > layerOf(i, false), 'следующая карта поверх предыдущей');
    assert.ok(layerOf(0, true) > layerOf(i, false), 'раскрытая карта поверх всех');
  }
  let used = 0;
  for (const f of files.filter(f => f.endsWith('.tsx') && !f.endsWith('/Arc.tsx'))) {
    for (const [tag] of read(f).matchAll(/<Arc\b[\s\S]*?leave=/g)) { used++; assert.doesNotMatch(tag, /\sz=|zIndex/, `${f}: слой карты задан вручную`); }
  }
  assert.ok(used > 0);
});

test('в стилях слой карт не зависит от состояния экрана', () => {
  for (const f of files.filter(f => f.endsWith('.css'))) {
    for (const [, selector, body] of read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/\.ax-(arc|deck|card)(?![\w-])[^\s,]*\s*(,|$)/.test(selector.trim())) assert.doesNotMatch(body, /(^|[;\s])z-index\s*:/, `${f}: ${selector.trim()}`);
    }
  }
});
