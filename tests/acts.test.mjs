// Экран активностей: данные из движка, предсказание последствий, распределение дел по вкладкам, подписи и картинки.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHost } from '../src/core/runtime.ts';
import { memoryStorage } from '../src/core/env.ts';
import { GameAdapter, STEP_SECONDS } from '../src/adapters/gameAdapter.ts';
import { actEffects, actsView } from '../src/adapters/vm/acts.ts';
import { spendTabOf, spendView } from '../src/adapters/vm/spend.ts';
import { loadDerivedModules } from '../tools/harness/runtimes.mjs';

const read = file => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const icons = read('src/design/activity-icons.json');
const mods = await loadDerivedModules('ru');
let n = 0;
const id = () => `acts-${++n}`;

async function live(seed, iso) {
  const a = new GameAdapter();
  await a.boot(async () => createHost(mods.derivedModule, {
    lang: 'ru', storage: memoryStorage(), seed, clock: { now: () => Date.parse('2026-12-26T09:30:00Z'), monotonic: () => 0 },
    viewRandom: () => 0.5, loadEra: async () => mods.eraModule.ERA,
  }));
  assert.ok(await a.startLife(id(), 0, iso ? { iso } : undefined));
  for (let i = 0; i < 500 && !a.getSnapshot().companionsReady; i++) await new Promise(r => setTimeout(r, 1));
  a.revealCertificate(id());
  a.beginLife(id());
  return a;
}
/** Проживает жизнь и на каждом новом году вызывает visit. */
function eachYear(a, visit) {
  let year = -1;
  for (let i = 0, turn = 0; i < 400000 && a.getSnapshot().lifePhase === 'life'; i++) {
    const S = a.host.top.S;
    if (S.pending) { const c = S.pending.view.choices; a.choose(id(), S.pending.id, c[turn++ % c.length].k); continue; }
    if (S.age !== year) { year = S.age; visit(year); }
    a.advance(STEP_SECONDS * 4);
  }
}

test('каждое дело движка стоит ровно на одной вкладке', async () => {
  const a = await live('acts-tabs', 'RUS');
  eachYear(a, age => {
    if (age % 3) return;
    const shop = a.view(T => (T.shopCan() ? T.shopItems().map(x => x.id) : []));
    const shown = ['people', 'money'].flatMap(tab => a.view(T => spendView(T, tab))?.items.map(x => x.id) ?? []);
    const cards = [...new Set((a.view(actsView)?.acts ?? []).map(x => x.id).filter(x => x !== 'diet'))];
    assert.deepEqual([...shown, ...cards].sort(), [...shop].sort());
    for (const x of shop) assert.ok(['people', 'money', 'activities'].includes(spendTabOf(x)));
  });
});

test('карты названы, у каждой есть картинка, а «Сейчас» состоит из доступных дел', async () => {
  const ru = read('src/i18n/ru/acts.json');
  for (const [seed, iso] of [['acts-a', 'RUS'], ['acts-b', undefined], ['acts-c', undefined]]) {
    const a = await live(seed, iso);
    eachYear(a, () => {
      const v = a.view(actsView);
      if (!v) return;
      assert.equal(new Set(v.acts.map(x => x.key)).size, v.acts.length, 'ключи карт повторяются');
      for (const x of v.acts) {
        assert.ok(x.name, x.key);
        if (x.label !== 'gear') assert.ok(ru[`acts.n.${x.label.replaceAll('@', '.')}`], `нет названия: ${x.label}`);
        if (x.group) assert.ok(ru[`acts.n.${x.group}`]);
        const [item, option] = x.key.split('@');
        const icon = x.id === 'diet' ? icons.diet[option] : x.hobby ? (x.hobby.startsWith('sp_') ? icons.sport[x.hobby.slice(3)] : icons.hobby[x.hobby]) : icons.action[x.key] ?? icons.action[item];
        assert.ok(icon, `нет картинки: ${x.key}`);
      }
      for (const k of v.now) assert.ok(v.acts.find(x => x.key === k)?.avail, k);
    });
  }
});

test('показанные последствия совпадают с тем, что сделает движок, а примерка не меняет жизнь', async () => {
  const a = await live('acts-fx', 'RUS');
  let done = 0, turn = 0;
  eachYear(a, age => {
    if (age % 2) return;
    const can = (a.view(actsView)?.acts ?? []).filter(x => x.avail && x.group !== 'diet' && x.id !== 'nightgrad');
    if (!can.length) return;
    const act = can[turn++ % can.length], before = JSON.stringify(a.host.top.S);
    const fx = a.view(T => actEffects(T, act.key));
    assert.equal(JSON.stringify(a.host.top.S), before, 'примерка изменила жизнь');
    assert.ok(a.buy(id(), act.key), act.key);
    const real = {};
    for (const e of a.getSnapshot().lastSpend.entries) for (const f of e.fx) real[f.k] = (real[f.k] ?? 0) + f.d;
    a.dismissLastSpend();
    for (const [k, d] of Object.entries(fx)) assert.equal(real[k], d, `${act.key}: ${k}`);
    done++;
  });
  assert.ok(done > 10);
});

test('у каждой нарисованной иконки есть файл', () => {
  const files = fs.readdirSync(new URL('../src/design/activity-icons/', import.meta.url)).map(f => f.replace(/\.webp$/, ''));
  assert.deepEqual(files.sort(), [...icons.drawn].sort());
});
