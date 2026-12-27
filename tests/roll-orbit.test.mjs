// Орбита-подсказка рулетки: цикл замыкается без скачка.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CYCLE, orbitSpeed } from '../src/screens/roll/orbitArt.ts';

test('за цикл орбита делает ровно один круг, а скорость нигде не скачет', () => {
  let angle = 0, jump = 0, top = 0;
  for (let c = 0; c < CYCLE; c++) {
    angle += orbitSpeed(c);
    top = Math.max(top, orbitSpeed(c));
    jump = Math.max(jump, Math.abs(orbitSpeed((c + 1) % CYCLE) - orbitSpeed(c)));
  }
  assert.ok(Math.abs(angle - Math.PI * 2) < 1e-6);
  assert.ok(jump < top / 100, 'скорость меняется плавно, и на стыке циклов тоже');
  assert.ok(orbitSpeed(0) > 0, 'в покое орбита медленно плывёт');
});
