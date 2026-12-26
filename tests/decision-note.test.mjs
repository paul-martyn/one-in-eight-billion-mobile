// Сноска под ситуацией (decisionNote): пояснение отделяется во всех языках, и ни одно слово текста не теряется.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDerivedModules } from '../tools/harness/runtimes.mjs';
import { createHost } from '../src/core/runtime.ts';
import { CoreEntropy } from '../src/core/entropy.ts';
import * as C from '../src/adapters/commands.ts';
import { installHooks } from '../src/adapters/hooks.ts';
import { NOTE_RULES, sentences, splitNote } from '../src/adapters/vm/decisionNote.ts';
import { decisionExtra } from '../src/adapters/vm/life.ts';
import { plain } from '../src/adapters/text.ts';

const NOW = Date.parse('2026-11-01T09:30:00.000Z');
const LANGS = ['en', 'ru', 'de', 'es', 'fr'];

async function life(lang, seed) {
  const mods = await loadDerivedModules(lang);
  const h = createHost(mods.derivedModule, { storage: null, seed, lang, clock: { now: () => NOW, monotonic: () => 0 }, viewRandom: () => 0.123, loadEra: async () => mods.eraModule.ERA });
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

const words = s => s.split(/\s+/).filter(Boolean).sort().join(' ');

test('шаблоны сносок есть в каждом языке, и предложений в них поровну', async () => {
  const dicts = {};
  for (const lang of LANGS) dicts[lang] = (await life(lang, 'note-0')).I18N_T;
  for (const [id, rules] of Object.entries(NOTE_RULES)) {
    for (const [key, ...at] of rules) {
      const counts = LANGS.map(l => sentences((dicts[l][key] ?? '').trim()).length);
      assert.ok(counts[0] > 0 && new Set(counts).size === 1, `${id} ${key}: ${counts}`);
      assert.ok(at.every(i => i < counts[0]), `${id} ${key}: ${at} из ${counts[0]}`);
      // Подставленные значения не мешают узнать предложение.
      for (const l of LANGS) {
        const filled = dicts[l][key].trim().replace(/\{\{(?:\d+:)?([^|}]*)[^}]*\}\}/g, '$1').replace(/\(\(([^|)]*)[^)]*\)\)/g, '$1').replace(/\{\d+\}(#[^\s.,;:!?)]+)?/g, 'Xy');
        const before = 'Zzz zzz.';
        const { body, note } = splitNote({ I18N_T: dicts[l] }, id, `${before} ${filled}`);
        assert.equal(sentences(note).length, at.length || counts[0], `${l} ${id} ${key}: ${note}`);
        assert.equal(words(`${body} ${note}`), words(`${before} ${filled}`));
      }
    }
  }
});

for (const lang of LANGS) {
  test(`решения в игре: ситуация и сноска вместе дают текст ядра (${lang})`, async () => {
    const noted = new Set(), seen = new Set();
    for (const seed of ['nt-1', 'nt-2', 'nt-3']) {
      const T = await life(lang, seed);
      for (const age of [2, 11, 17, 21, 26, 32, 38, 46, 55, 66, 76]) {
        for (let i = 0; i < 60000 && T.S.phase === 'life' && T.S.age < age; i++) {
          if (T.S.pending) C.chooseOption(T, T.S.pending.id, T.S.pending.view.choices.at(-1).k);
          else C.step(T, 0.5, T.lossNew);
        }
        if (T.S.phase !== 'life') break;
        T.S.pending = null;
        const keep = JSON.stringify(T.S);
        for (const id of Object.keys(T.DEC)) {
          T.S = JSON.parse(keep);
          try { T.openDecision(id, {}); } catch { continue; }
          if (T.S.pending?.id !== id) continue;
          const v = decisionExtra(T), full = plain(T.S.pending.view.body);
          assert.equal(words(`${v.body} ${v.note}`), words(full), `${id}, ${seed}, ${age}`);
          assert.ok(v.body || !full, `${id}: пустая ситуация`);
          seen.add(id);
          if (v.note) noted.add(id);
          if (process.env.SHOW && v.note) console.log(`# ${id}\n#   ${v.body}\n#   (i) ${v.note}`);
          if (id === 'temper' || id === 'natq' || id === 'prq') assert.ok(v.note, `${id}: нет сноски`);
        }
        T.S = JSON.parse(keep);
      }
    }
    console.log(`# ${lang}: решений ${seen.size}, со сноской ${noted.size}: ${[...noted].sort().join(' ')}`);
    assert.ok(noted.has('temper') && noted.size >= 8, [...noted].join(' '));
  });
}
