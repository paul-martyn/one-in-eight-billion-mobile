// Орбита вокруг планеты на рулетке: пунктир и надпись, которая по ней едет. Рисуется на холсте:
// буквы один раз снимаются в спрайты и дальше только переставляются. (SVG-текст по пути браузер
// заново раскладывал и красил каждый кадр, и подсказка дёргалась вместе с планетой.)
// Координаты — макета 393 × 852; холст занимает только полосу вокруг орбиты (BOX).

export const BOX = { x: -20, y: 340, w: 433, h: 150 };
const E = { cx: 196.5, cy: 411.8, rx: 191.4, ry: 44.2 };
/** Планета закрывает дальнюю половину орбиты. */
const DISC = { x: 196.5, y: 386, r: 163.9 };
const FONT = '700 15px Fredoka, Rubik, system-ui, sans-serif';
const INK = '#5a3418', SPACING = 1.8, RAISE = 5, STEPS = 720;

type At = { x: number; y: number; a: number };
/** Орбита по длине: от дальней точки влево, вперёд и вправо. */
const orbit = (() => {
  const at: number[] = [0], pt = (i: number) => { const u = (i / STEPS) * Math.PI * 2; return { x: E.cx - E.rx * Math.sin(u), y: E.cy - E.ry * Math.cos(u) }; };
  for (let i = 1; i <= STEPS; i++) { const p = pt(i - 1), q = pt(i); at.push(at[i - 1]! + Math.hypot(q.x - p.x, q.y - p.y)); }
  const length = at[STEPS]!;
  const place = (s: number): At => {
    const d = ((s % length) + length) % length;
    let lo = 0, hi = STEPS;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m]! <= d) lo = m; else hi = m; }
    const p = pt(lo), q = pt(hi), t = (d - at[lo]!) / (at[hi]! - at[lo]!);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, a: Math.atan2(q.y - p.y, q.x - p.x) };
  };
  return { length, place };
})();

/** Рисовальщик орбиты. scale — пикселей холста на единицу макета. */
export function makeOrbit(canvas: HTMLCanvasElement, text: string, scale: number) {
  const g = canvas.getContext('2d');
  canvas.width = Math.round(BOX.w * scale);
  canvas.height = Math.round(BOX.h * scale);
  if (!g) return () => {};
  g.font = FONT;
  const letters = [...text], widths = letters.map(c => g.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0);

  // Спрайты: сначала все контуры, под ними — буквы (как paint-order: stroke).
  const cell = 34, sheet = document.createElement('canvas');
  sheet.width = Math.ceil(cell * scale) * letters.length;
  sheet.height = Math.ceil(cell * scale) * 2;
  const px = Math.ceil(cell * scale), s = sheet.getContext('2d')!;
  letters.forEach((c, i) => [0, 1].forEach(row => {
    s.setTransform(scale, 0, 0, scale, i * px + px / 2, row * px + px * 0.65);
    s.font = FONT;
    s.textAlign = 'center';
    s.lineJoin = 'round';
    if (row === 0) { s.lineWidth = 3; s.strokeStyle = INK; s.strokeText(c, 0, 0); } else { s.fillStyle = '#ffffff'; s.fillText(c, 0, 0); }
  }));

  /** p — доля круга, пройденная надписью; spread — насколько разошлись буквы, 0–1. */
  return (p: number, spread: number) => {
    g.setTransform(scale, 0, 0, scale, -BOX.x * scale, -BOX.y * scale);
    g.clearRect(BOX.x, BOX.y, BOX.w, BOX.h);
    const gap = SPACING + 3.4 * spread;
    let at = (0.5 + p) * orbit.length - (total + gap * letters.length) / 2;
    const places = widths.map(w => { const q = orbit.place(at + w / 2); at += w + gap; return q; });
    for (const front of [false, true]) {
      g.save();
      g.beginPath();
      if (front) g.rect(BOX.x, E.cy, BOX.w, BOX.h);
      else {
        g.rect(BOX.x, BOX.y, BOX.w, E.cy - BOX.y);
        g.moveTo(DISC.x + DISC.r, DISC.y);
        g.arc(DISC.x, DISC.y, DISC.r, 0, Math.PI * 2);
      }
      g.clip('evenodd');
      g.globalAlpha = front ? 0.95 : 0.7;
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.setLineDash([14, 12]);
      g.lineDashOffset = -p * 871;
      g.beginPath();
      g.ellipse(E.cx, E.cy, E.rx, E.ry, 0, front ? Math.PI : 0, front ? 0 : Math.PI, true);
      g.stroke();
      g.globalAlpha = 1;
      for (const row of [0, 1]) places.forEach((q, i) => {
        if (front ? q.y < E.cy - 24 : q.y > E.cy + 24) return;
        g.save();
        g.translate(q.x, q.y);
        g.rotate(q.a);
        g.drawImage(sheet, i * px, row * px, px, px, -cell / 2, -RAISE - cell * 0.65, px / scale, px / scale);
        g.restore();
      });
      g.restore();
    }
  };
}
