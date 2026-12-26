// Сцена «Жизни» отличает смерть близкого от отъезда: householdScene().lost называет умерших теми же ключами, что и сцена.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDerivedRuntime, loadDerivedModules } from '../tools/harness/runtimes.mjs';
import { CLOCK, HOOK_RECORDERS } from '../tools/harness/scenarios.mjs';
import { householdScene } from '../src/adapters/vm/appearance.ts';

await loadDerivedModules('en');

function life() {
  const rt = createDerivedRuntime({ clockAt: CLOCK, lang: 'en', entropySeed: 77 });
  rt.eval(HOOK_RECORDERS);
  rt.eval('setRng(seedRng("loss"))');
  rt.eval(`newLife('birth',60,"ESP",null)`);
  rt.eval(`S.phase='life'`);
  return rt.core.top;
}
const idOf = (scene, prefix) => scene.people.find(p => p.look.id.startsWith(prefix))?.look.id;

test('умерший родитель уходит со сцены и назван среди умерших', () => {
  const T = life(), mom = idOf(householdScene(T), 'mom|');
  assert.ok(mom);
  assert.ok(!householdScene(T).lost.includes(mom));
  T.S.fam.mom.alive = false;
  T.S.fam.mom.diedAt = T.S.age;
  const after = householdScene(T);
  assert.equal(idOf(after, 'mom|'), undefined);
  assert.ok(after.lost.includes(mom));
});

test('ребёнок бывшего партнёра, с которым нет связи, не считается умершим', () => {
  const T = life(), kid = { name: { full: 'Ana Ruiz' }, sex: 'F', bornAt: 0, alive: false };
  T.S.fam.kids = [kid];
  assert.ok(householdScene(T).lost.includes('kid|Ana Ruiz|F'));
  kid.cut = 3;
  assert.ok(!householdScene(T).lost.includes('kid|Ana Ruiz|F'));
});
