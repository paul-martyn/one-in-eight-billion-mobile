// Числа в ответах (answerEffects) совпадают с тем, что ядро делает после выбора.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDerivedModules } from '../tools/harness/runtimes.mjs';
import { createHost } from '../src/core/runtime.ts';
import { CoreEntropy } from '../src/core/entropy.ts';
import * as C from '../src/adapters/commands.ts';
import { installHooks } from '../src/adapters/hooks.ts';
import { answerEffects } from '../src/adapters/vm/answerEffects.ts';

const NOW = Date.parse('2026-11-01T09:30:00.000Z');

function life(mods, seed) {
  const h = createHost(mods.derivedModule, { storage: null, seed, clock: { now: () => NOW, monotonic: () => 0 }, viewRandom: () => 0.123, loadEra: async () => mods.eraModule.ERA });
  const T = h.top;
  installHooks(T, { log() {}, decision() {}, death() {}, year() {}, error(e) { throw e; } });
  const comp = new CoreEntropy(h.entropy.getState() ^ 0x5bd1e995);
  let done = false;
  C.startLife(T, { now: NOW, companionRng: comp.next, onCompanions: () => { done = true; } });
  for (let i = 0; i < 100000 && !done; i++) h.drainTimers();
  C.revealCertificate(T);
  C.beginLife(T, NOW);
  return T;
}

test('показанные изменения — те, что ядро применяет', async () => {
  const mods = await loadDerivedModules();
  const checked = new Set();
  for (const seed of ['fx-1', 'fx-2', 'fx-3', 'fx-4', 'fx-5', 'fx-6']) {
    const T = life(mods, seed);
    for (const age of [11, 17, 21, 26, 32, 38, 46, 55, 66, 76]) {
      for (let i = 0; i < 60000 && T.S.phase === 'life' && T.S.age < age; i++) {
        if (T.S.pending) C.chooseOption(T, T.S.pending.id, T.S.pending.view.choices.at(-1).k);
        else C.step(T, 0.5, T.lossNew);
      }
      if (T.S.phase !== 'life') break;
      T.S.pending = null;
      const keep = JSON.stringify(T.S);
      // Посередине шкалы: у краёв ядро обрезает изменение.
      const fresh = () => { T.S = JSON.parse(keep); T.S.pending = null; Object.assign(T.S.st, { hl: 50, h: 50, so: 50 }); };
      const open = id => { fresh(); try { T.openDecision(id, {}); } catch { return false; } return T.S.pending?.id === id; };
      for (const id of Object.keys(T.DEC)) {
        if (!open(id)) continue;
        for (const { k } of T.S.pending.view.choices) {
          if (!open(id) || !T.S.pending.view.choices.some(c => c.k === k)) continue;
          const { fx } = answerEffects(T, id, k, []);
          if (!fx.length) continue;
          const before = { ...T.S.st, kE: T.S.kE };
          C.chooseOption(T, id, k);
          const want = Object.fromEntries(fx.map(f => [f.k, f]));
          for (const s of ['hl', 'h', 'so']) {
            const d = Math.round((T.S.st[s] - before[s]) * 100) / 100, f = want[s];
            assert.equal(d, f ? (f.up ? f.n : -f.n) : 0, `${id}|${k} ${s}, ${seed}, ${age}`);
          }
          // Знания показываются местом среди ровесников, поэтому прибавка проверяется по их запасу (kE).
          if (want.sm) assert.ok(T.S.kE > (before.kE ?? -Infinity), `${id}|${k} sm, ${seed}, ${age}`);
          else assert.equal(T.S.st.sm, before.sm, `${id}|${k} sm, ${seed}, ${age}`);
          checked.add(`${id}|${k}`);
        }
      }
      T.S = JSON.parse(keep);
    }
  }
  console.log(`# сверено ответов: ${checked.size}: ${[...checked].sort().join(' ')}`);
  assert.ok(checked.size >= 15, [...checked].join(' '));
});
