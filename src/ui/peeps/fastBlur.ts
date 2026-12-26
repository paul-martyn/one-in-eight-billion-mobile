// Размытие Гаусса для добора контура — тот же расчёт, что gaussBlur генератора, но без лишней работы.
//
// Генератор размывает силуэт детали (около 800 × 750 px) прямо в основном потоке: на семью из десяти человек уходило
// больше секунды, и всё это время экран стоял. Почти весь силуэт — ровное «пусто» или «сплошь»: там размытие ничего
// не меняет, и точка берётся как есть. Считаются только точки у края. Результат тот же (tests/peeps-blur.test.mjs).
// Копию генератора мы не правим: функцию подменяет vite.config.ts при сборке.

/** a — непрозрачность 0…1, W × H; s — сигма, px. */
export function gaussBlur(a: Float32Array, W: number, H: number, s: number): Float32Array {
  const r = Math.ceil(3 * s), n = 2 * r + 1, k = new Float32Array(n);
  let sum = 0;
  for (let i = -r; i <= r; i++) sum += (k[i + r] = Math.exp(-(i * i) / (2 * s * s)));
  for (let i = 0; i < n; i++) k[i]! /= sum;
  const t = new Float32Array(W * H), o = new Float32Array(W * H);
  // По строкам: none и full — сколько в окне точек «пусто» и «сплошь».
  for (let y = 0; y < H; y++) {
    const row = y * W;
    let none = 0, full = 0;
    const count = (x: number, d: number) => { const v = a[row + x]!; if (v === 0) none += d; else if (v === 1) full += d; };
    for (let x = 0; x < Math.min(r, W); x++) count(x, 1);
    for (let x = 0; x < W; x++) {
      if (x + r < W) count(x + r, 1);
      if (x - r - 1 >= 0) count(x - r - 1, -1);
      const from = Math.max(0, x - r), to = Math.min(W - 1, x + r);
      if (none === to - from + 1) continue;
      if (full === n) { t[row + x] = 1; continue; }
      let v = 0;
      for (let i = from, j = from - x + r; i <= to; i++, j++) v += a[row + i]! * k[j]!;
      t[row + x] = v;
    }
  }
  // По столбцам — то же, но счётчики свои у каждого столбца.
  const none = new Int32Array(W), full = new Int32Array(W);
  const count = (y: number, d: number) => {
    const row = y * W;
    for (let x = 0; x < W; x++) { const v = t[row + x]!; if (v === 0) none[x]! += d; else if (v === 1) full[x]! += d; }
  };
  for (let y = 0; y < Math.min(r, H); y++) count(y, 1);
  for (let y = 0; y < H; y++) {
    if (y + r < H) count(y + r, 1);
    if (y - r - 1 >= 0) count(y - r - 1, -1);
    const from = Math.max(0, y - r), to = Math.min(H - 1, y + r), rows = to - from + 1, row = y * W;
    for (let x = 0; x < W; x++) {
      if (none[x] === rows) continue;
      if (full[x] === n) { o[row + x] = 1; continue; }
      let v = 0;
      for (let i = from, j = from - y + r, p = from * W + x; i <= to; i++, j++, p += W) v += t[p]! * k[j]!;
      o[row + x] = v;
    }
  }
  return o;
}
