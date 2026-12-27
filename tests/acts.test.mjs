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
    // Варианты считаем по одному: поездки делятся между «Занятиями» и «Людьми» по спутнику.
    const keys = it => (it.opts ?? it.options)?.length ? (it.opts ?? it.options).map(o => o.id ?? o.key) : [it.id];
    const shop = a.view(T => (T.shopCan() ? T.shopItems().flatMap(keys) : []));
    const shown = ['people', 'money'].flatMap(tab => a.view(T => spendView(T, tab))?.items.flatMap(keys) ?? []);
    const acts = (a.view(actsView)?.acts ?? []).filter(x => x.id !== 'diet');
    const cards = [...acts.map(x => x.key), ...(acts.some(x => x.pause) ? ['hobpause'] : [])];
    assert.deepEqual([...shown, ...cards].sort(), [...shop].sort());
    assert.ok(acts.every(x => !/^(trip|abroad|hometrip|visittrip)@(?!solo$)/.test(x.key)), 'поездка с людьми на «Занятиях»');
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
      for (const x of v.acts) if (x.group === 'move') assert.ok(x.label === x.key && !x.look, `переезд подписан как поездка: ${x.key}`);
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

test('бросить курить и лечиться от алкоголя можно по своему желанию', async () => {
  const a = await live('acts-quit', 'RUS');
  let smoke = 0, drink = 0, checked = false;
  eachYear(a, age => {
    const S = a.host.top.S;
    if (age === 30) {
      assert.ok(!(a.view(actsView)?.acts ?? []).some(x => x.id === 'quitsmoke' && !S.smoker), 'карта у некурящего');
      S.smoker = true; S.alc = { since: 26, y: 4 }; S.money = Math.max(S.money, 1e6);
      checked = true;
    }
    if (age < 30 || age > 60) return;
    for (const key of ['quitsmoke', 'quitdrink']) {
      const act = a.view(actsView)?.acts.find(x => x.key === key);
      if (!act?.avail) continue;
      assert.equal(act.suit, 'health');
      const money = S.money, price = key === 'quitdrink' ? a.host.top.incomeAt(a.host.top.C(), 0.5) * 0.08 : 0;
      assert.ok(a.buy(id(), key), key);
      assert.ok(a.getSnapshot().lastSpend.entries.length);
      if (S.money > 0) assert.ok(Math.abs(money - S.money - price) < 1, `${key}: списано ${money - S.money}, цена ${price}`);
      a.dismissLastSpend();
      assert.equal(a.view(actsView).acts.some(x => x.key === key && x.avail), false, 'вторая попытка в том же году');
      if (key === 'quitsmoke') smoke++; else drink++;
    }
  });
  assert.ok(checked && smoke > 0 && drink > 0, `${checked} ${smoke} ${drink}`);
});
