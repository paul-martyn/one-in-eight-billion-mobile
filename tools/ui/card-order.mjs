#!/usr/bin/env node
// Порядок карт: ни одна карта не должна перепрыгивать через соседнюю, пока раздаются или складываются карты.
//
// npm run check:cards                 — жизни в 12, 38 и 70 лет, все вкладки с картами, свой dev-сервер Vite
// npm run check:cards -- --ages 38    — только один возраст
//
// Проходит разделы вперёд и назад, раскрывает и складывает каждую группу, меняет раздел при раскрытой карте. На каждом
// кадре смотрит, какая из двух наложенных карт сверху; если за одну анимацию порядок пары сменился, это прыжок (код 1).
// Браузер — установленный Google Chrome (playwright-core, channel «chrome»); другой путь — CHROME_PATH.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { GameAdapter, STEP_SECONDS } from '../../src/adapters/gameAdapter.ts';
import { memoryStorage } from '../../src/core/env.ts';
import { createHost } from '../../src/core/runtime.ts';
import { loadDerivedModules } from '../harness/runtimes.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const at = process.argv.indexOf('--ages');
const ages = (at >= 0 ? process.argv[at + 1] : '12,38,70').split(',').map(Number);
const names = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/ru/common.json'), 'utf8'));
const TABS = ['people', 'activities', 'money'];
/** Дольше самой длинной раздачи вместе с переходом слоя после неё, мс. */
const SETTLE = 1300;

/** Сохранение жизни нужного возраста: первая из жизней с этими зёрнами, которая до него дошла. */
async function lifeAt(age) {
  const { derivedModule, eraModule } = await loadDerivedModules('ru');
  for (let seed = 1; seed < 20; seed++) {
    const storage = memoryStorage(), a = new GameAdapter();
    let n = 0;
    const id = () => `cards-${++n}`;
    await a.boot(async () => createHost(derivedModule, { lang: 'ru', storage, seed: `cards-${seed}`, clock: { now: () => Date.now(), monotonic: () => 0 }, viewRandom: () => 0.5, loadEra: async () => eraModule.ERA }));
    await a.startLife(id(), 0, { iso: 'RUS' });
    for (let i = 0; i < 500 && !a.getSnapshot().companionsReady; i++) await new Promise(r => setTimeout(r, 1));
    a.revealCertificate(id());
    a.beginLife(id());
    for (let i = 0; i < 400000 && a.getSnapshot().lifePhase === 'life'; i++) {
      const S = a.host.top.S;
      if (S.pending) { const c = S.pending.view.choices; a.choose(id(), S.pending.id, c[i % c.length].k); continue; }
      if (S.age >= age) { a.host.top.save(); return storage.dump(); }
      a.advance(STEP_SECONDS * 4);
    }
  }
  throw new Error(`не нашлось жизни, дошедшей до ${age} лет`);
}

// Выполняется в странице: запоминает верхнюю карту каждой наложенной пары, stop() отдаёт смены порядка.
function watchOrder() {
  const last = new Map(), flips = [], decks = new Map(), t0 = performance.now();
  let on = true, frames = 0;
  const nameOf = e => { const d = e.closest('.ax-deck'); if (!decks.has(d)) decks.set(d, decks.size); return `${e.getAttribute('aria-label')} [${decks.get(d)}]`; };
  const tick = () => {
    if (!on) return;
    frames++;
    const cards = [...document.querySelectorAll('.ax-card')].map(e => ({ e, r: e.getBoundingClientRect(), name: nameOf(e) }));
    cards.forEach((a, i) => cards.slice(i + 1).forEach(b => {
      const x0 = Math.max(a.r.left, b.r.left), x1 = Math.min(a.r.right, b.r.right), y0 = Math.max(a.r.top, b.r.top), y1 = Math.min(a.r.bottom, b.r.bottom);
      if (x1 - x0 < 3 || y1 - y0 < 3) return;
      const under = document.elementsFromPoint((x0 + x1) / 2, (y0 + y1) / 2), ia = under.findIndex(e => a.e.contains(e)), ib = under.findIndex(e => b.e.contains(e));
      if (ia < 0 || ib < 0) return;
      const key = `${a.name} / ${b.name}`, top = ia < ib ? a.name : b.name, was = last.get(key);
      if (was && was !== top) flips.push(`${Math.round(performance.now() - t0)} мс: ${key}, наверх вышла ${top}`);
      last.set(key, top);
    }));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__stopOrder = () => { on = false; return { frames, flips }; };
}

async function check(browser, url, age) {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, locale: 'ru' });
  const page = await context.newPage(), bad = [];
  let moves = 0;
  try {
    const save = await lifeAt(age);
    await context.addInitScript(all => { for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); localStorage.setItem('1in8b-mobile/v1:mobile.locale', 'ru'); }, save);
    await page.goto(url);
    // Сохранённая жизнь открывается сразу, на паузе.
    await page.locator('.ps').waitFor({ timeout: 60000 });
    await page.evaluate(() => window.__game.setPaused('cards-play', false));
    await page.locator('.ps').waitFor({ state: 'detached' });
    /** Делает шаг и следит за картами, пока они не встанут. */
    const step = async (name, act) => {
      await page.evaluate(watchOrder);
      await act();
      await page.waitForTimeout(SETTLE);
      const { frames, flips } = await page.evaluate(() => window.__stopOrder());
      if (frames < 15) throw new Error(`слишком мало кадров (${frames}), проверка ненадёжна: ${name}`);
      moves++;
      bad.push(...flips.map(f => `${age} лет, ${name}, ${f}`));
    };
    const live = '.ax-deck:not([aria-hidden]) .ax-card';
    const tap = card => card.tap({ position: { x: 16, y: 40 } });
    const back = page.locator('.ax-exit button');
    for (const tab of TABS) {
      await page.locator('.stickers').getByRole('button', { name: names[`tab.${tab}`], exact: true }).click();
      await page.waitForTimeout(900);
      const suits = page.locator('.ax-suits button'), count = await suits.count();
      if (!count) continue;
      const order = [...Array(count).keys()], tour = [...order.slice(1), ...order.slice(0, -1).reverse()];
      for (const i of tour) {
        const suit = await suits.nth(i).getAttribute('aria-label');
        await step(`${tab}, раздел «${suit}»`, () => suits.nth(i).click());
        const boxes = await page.locator(`${live}.is-box`).count();
        for (let b = 0; b < boxes; b++) {
          const box = page.locator(`${live}.is-box`).nth(b), name = await box.getAttribute('aria-label');
          await step(`${tab}, раздел «${suit}», раскрыть «${name}»`, () => tap(box));
          await step(`${tab}, раздел «${suit}», сложить «${name}»`, () => back.click());
        }
        // Раскрытая карта остаётся открытой: следующий раздел раздаётся поверх неё.
        const card = page.locator(`${live}:not(.is-box)`).first();
        if (await card.count()) { await tap(card); await page.waitForTimeout(500); }
      }
    }
  } finally {
    await context.close();
  }
  if (!moves) throw new Error(`${age} лет: ни одной вкладки с картами`);
  return { age, moves, bad };
}

async function launch() {
  if (process.env.CHROME_PATH) return chromium.launch({ executablePath: process.env.CHROME_PATH });
  return chromium.launch({ channel: 'chrome' });
}

const { createServer } = await import('vite');
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 4197, strictPort: false } });
await server.listen();
const browser = await launch();
let failed = false;
try {
  for (const { age, moves, bad } of await Promise.all(ages.map(age => check(browser, server.resolvedUrls.local[0], age)))) {
    console.log(`${age} лет: ${moves} анимаций, прыжков — ${bad.length}`);
    for (const line of bad) console.log(`  ${line}`);
    failed ||= bad.length > 0;
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
