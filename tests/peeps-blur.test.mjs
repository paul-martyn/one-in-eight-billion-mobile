// Быстрое размытие добора контура (src/ui/peeps/fastBlur.ts) даёт ту же маску, что gaussBlur генератора.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gaussBlur } from '../src/ui/peeps/fastBlur.ts';

const source = readFileSync(new URL('../src/vendor/peepulation/peepulation.js', import.meta.url), 'utf8');
const body = source.match(/function gaussBlur\(a, W, H, s\) \{[\s\S]*?\n\}/);
const original = new Function(`${body[0]}; return gaussBlur;`)();
/** Непрозрачность маски — как в bakeThick генератора. */
const mask = blurred => Array.from(blurred, v => Math.round(Math.min(1, Math.max(0, 14 * v - 0.7)) * 255));

test('fast blur matches the generator', () => {
  const W = 240, H = 200, a = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Круг со сглаженным краем, кольцо и сплошная полоса до края рамки.
    const d = 60 - Math.hypot(x - 90, y - 100), ring = 6 - Math.abs(40 - Math.hypot(x - 180, y - 60));
    a[y * W + x] = Math.max(0, Math.min(1, Math.max(d, ring, y > 185 ? 1 : 0)));
  }
  for (const sigma of [0.3, 1.2, 3.7, 8]) {
    const want = mask(original(a, W, H, sigma)), got = mask(gaussBlur(a, W, H, sigma));
    let worst = 0;
    for (let i = 0; i < want.length; i++) worst = Math.max(worst, Math.abs(want[i] - got[i]));
    assert.ok(worst <= 1, `sigma ${sigma}: расхождение ${worst} из 255`);
  }
});
