// Орбита вокруг планеты на рулетке: пунктир и надпись, которая по ней едет. Рисуется на холсте:
// буквы один раз снимаются в спрайты и дальше только переставляются.
// Орбита — кольцо в объёме, видимое чуть сверху: штрихи и буквы стоят на нём через равные углы и
// вращаются вместе, поэтому к краям они сужаются и уходят за планету сами. Штрихов целое число на
// круг, и у вращения нет ни шва, ни места, где пунктир перескакивает.
// Координаты — макета 393 × 852; холст занимает только полосу вокруг орбиты (BOX).

export const BOX = { x: -20, y: 340, w: 433, h: 150 };
const TAU = Math.PI * 2;
const E = { cx: 196.5, cy: 411.8, rx: 191.4, ry: 44.2 };
/** Планета закрывает дальнюю половину орбиты. */
const DISC = { x: 196.5, y: 386, r: 163.9 };
const FONT = '700 15px Fredoka, Rubik, system-ui, sans-serif';
const INK = '#5a3418', SPACING = 2.2, RAISE = 5;
/** Штрихов на круг и доля штриха в шаге (в макете 14 и 12 px). */
const DASHES = 46, DASH = 0.54;

const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

// ---- Вращение ----
/** Цикл подсказки, мс: палец смахивает, орбита делает круг и замедляется, но не встаёт. */
export const CYCLE = 4400;
const PUSH_AT = 480, PUSH_IN = 380, PUSH_OUT = 2700;
/** Скорость покоя, рад/мс. */
const DRIFT = 0.00011;
/** Толчок пальца, 0–1: мягкий разгон и долгое торможение. */
const push = (c: number) => {
  const t = c - PUSH_AT;
  if (t <= 0 || t >= PUSH_IN + PUSH_OUT) return 0;
  return t < PUSH_IN ? smooth(t / PUSH_IN) : Math.pow(1 - smooth((t - PUSH_IN) / PUSH_OUT), 2);
};
/** За цикл — ровно один круг. */
const PEAK = (() => { let area = 0; for (let c = 0; c < CYCLE; c++) area += push(c); return (TAU - DRIFT * CYCLE) / area; })();
/** Скорость орбиты в момент c цикла, рад/мс: в конце цикла та же, что в начале следующего. */
export const orbitSpeed = (c: number) => DRIFT + PEAK * push(c);
/** Начало показа: надпись спереди, читается, и вот-вот появится палец. */
export const ORBIT_START = CYCLE - 700;
/** Угол, при котором посередине надписи — передняя точка орбиты ровно в середине спокойной части цикла. */
export const ORBIT_ANGLE = -DRIFT * 500;

/** Рисовальщик орбиты: angle — поворот, рад. scale — пикселей холста на единицу макета. */
export function makeOrbit(canvas: HTMLCanvasElement, text: string, scale: number) {
  const g = canvas.getContext('2d');
  canvas.width = Math.round(BOX.w * scale);
  canvas.height = Math.round(BOX.h * scale);
  if (!g) return () => {};
  g.font = FONT;
  const letters = [...text], widths = letters.map(c => g.measureText(c).width);
  const total = widths.reduce((a, b) => a + b + SPACING, -SPACING);
  let from = -total / 2;
  // Угол каждой буквы от середины надписи (0 — ближняя точка кольца, вправо — плюс).
  const angles = widths.map(w => { const a = (from + w / 2) / E.rx; from += w + SPACING; return a; });

  // Спрайты: сначала все контуры, под ними — буквы (как paint-order: stroke).
  const cell = 34, px = Math.ceil(cell * scale), sheet = document.createElement('canvas');
  sheet.width = px * letters.length;
  sheet.height = px * 2;
  const s = sheet.getContext('2d')!;
  letters.forEach((c, i) => [0, 1].forEach(row => {
    s.setTransform(scale, 0, 0, scale, i * px + px / 2, row * px + px * 0.65);
    s.font = FONT;
    s.textAlign = 'center';
    s.lineJoin = 'round';
    if (row === 0) { s.lineWidth = 3; s.strokeStyle = INK; s.strokeText(c, 0, 0); } else { s.fillStyle = '#ffffff'; s.fillText(c, 0, 0); }
  }));

  return (angle: number) => {
    g.setTransform(scale, 0, 0, scale, -BOX.x * scale, -BOX.y * scale);
    g.clearRect(BOX.x, BOX.y, BOX.w, BOX.h);

    // Штрихи: дальние бледнее, переход постепенный.
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.lineCap = 'round';
    const step = TAU / DASHES, half = (step * DASH) / 2;
    for (const front of [false, true]) {
      g.save();
      if (!front) {
        g.beginPath();
        g.rect(BOX.x, BOX.y, BOX.w, BOX.h);
        g.arc(DISC.x, DISC.y, DISC.r, 0, TAU);
        g.clip('evenodd');
      }
      for (let i = 0; i < DASHES; i++) {
        const a = angle + i * step, near = Math.cos(a);
        if (near >= 0 !== front) continue;
        g.globalAlpha = 0.6 + 0.35 * smooth(near + 0.5);
        g.beginPath();
        for (let k = 0; k <= 4; k++) { const b = a - half + (half * k) / 2; g.lineTo(E.cx + E.rx * Math.sin(b), E.cy + E.ry * Math.cos(b)); }
        g.stroke();
      }
      g.restore();
    }

    // Буквы стоят на кольце: ширина — проекция, наклон — касательная. Дальней стороны надписи не видно.
    for (const row of [0, 1]) angles.forEach((at, i) => {
      const a = angle + at, near = Math.cos(a);
      if (near <= 0.04) return;
      g.globalAlpha = smooth((near - 0.04) / 0.3);
      g.setTransform(scale * near, -scale * (E.ry / E.rx) * Math.sin(a), 0, scale, (E.cx + E.rx * Math.sin(a) - BOX.x) * scale, (E.cy + E.ry * Math.cos(a) - BOX.y) * scale);
      g.drawImage(sheet, i * px, row * px, px, px, -cell / 2, -RAISE - cell * 0.65, px / scale, px / scale);
    });
    g.globalAlpha = 1;
  };
}
