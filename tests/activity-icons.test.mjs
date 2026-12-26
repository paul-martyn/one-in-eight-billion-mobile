// Каждому занятию, фокусу, хобби и покупке назначена иконка (src/design/activity-icons.json).
// Списки берутся из самого движка, поэтому новое занятие без иконки роняет проверку.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createDerivedRuntime, loadDerivedModules } from '../tools/harness/runtimes.mjs';
import { CLOCK, HOOK_RECORDERS } from '../tools/harness/scenarios.mjs';

const icons = JSON.parse(fs.readFileSync(new URL('../src/design/activity-icons.json', import.meta.url), 'utf8'));
const HOW = 'Назначьте иконку в src/design/activity-icons.json, порядок действий: docs/activity-icons.md.';

await loadDerivedModules('en');
const runtime = seed => {
  const rt = createDerivedRuntime({ clockAt: CLOCK, lang: 'en', entropySeed: seed });
  rt.eval(HOOK_RECORDERS);
  return rt;
};

/** Элементы движка без иконки и записи, которых в движке больше нет. */
function compare(section, ids) {
  const known = Object.keys(icons[section]).filter(key => !key.includes('@'));
  assert.deepEqual(ids.filter(id => !known.includes(id)), [], `${section}: в игре есть, иконки нет. ${HOW}`);
  assert.deepEqual(known.filter(id => !ids.includes(id)), [], `${section}: запись лишняя, в движке этого нет`);
}

test('у фокусов, хобби, видов спорта и действий из движка есть иконки', () => {
  const rt = runtime(1);
  const keys = name => rt.eval(`Object.keys(${name})`);
  compare('focus', [...keys('FOCUS')]);
  compare('hobby', [...keys('HOBBIES')].filter(id => !id.startsWith('sp_')));
  compare('sport', [...keys('SPORTS')]);
  compare('action', [
    ...rt.eval('SHOP.map(item => item.id)'),
    ...[...keys('ITEMS')].map(id => 'own_' + id),
  ]);
});

test('реестр иконок согласован', () => {
  const all = [...icons.drawn, ...icons.wanted];
  assert.equal(new Set(all).size, all.length, 'иконка записана дважды');
  const used = new Set(['now']); // «Сейчас» — вкладка экрана, а не занятие
  for (const section of ['focus', 'hobby', 'sport', 'boardByCountry', 'diet', 'action'])
    for (const [id, icon] of Object.entries(icons[section])) {
      assert.ok(all.includes(icon), `${section}.${id}: иконки «${icon}» нет ни в drawn, ни в wanted`);
      used.add(icon);
    }
  assert.deepEqual(all.filter(icon => !used.has(icon)), [], 'иконка ничему не назначена');
});

test('варианты внутри действий, встреченные в прожитых жизнях, имеют иконки', () => {
  const missing = new Set();
  let seen = 0;
  for (let n = 0; n < 12; n++) {
    const rt = runtime(100 + n);
    rt.eval(`setRng(seedRng("icons-${n}"))`);
    rt.eval(`newLife('birth', 60, ${n % 3 ? 'null' : '"RUS"'}, null)`);
    rt.eval(`S.phase = 'life'`);
    const T = rt.core.top;
    for (let i = 0, turn = 0, year = -1; i < 20000 && T.S.phase === 'life'; i++) {
      if (T.S.pending) {
        const choices = T.S.pending.view.choices;
        T.choose(choices[(turn++ * 7 + n) % choices.length].k, '');
        continue;
      }
      if (Math.floor(T.S.age) !== year && T.shopCan()) {
        year = Math.floor(T.S.age);
        for (const item of T.shopItems())
          for (const option of item.opts ?? []) {
            seen++;
            const lesson = item.id === 'gear' && option.id.startsWith('gear@lv'); // иконка самого хобби
            if (!lesson && !icons.oneIconForAllOptions.includes(item.id) && !icons.action[option.id]) missing.add(option.id);
          }
      }
      rt.eval('tick(S.yearSec / 3)');
    }
  }
  assert.ok(seen > 0);
  assert.deepEqual([...missing], [], HOW);
});
