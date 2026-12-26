// Обводка текста делается одним способом — токенами --text-outline-… (outlineText в tokens.json):
// ровное кольцо, одинаковое снаружи и в отверстиях букв. Запрещены:
// - -webkit-text-stroke: зависит от paint-order (старые WebView рисуют контур поверх букв), а ступенька
//   вниз отдельной тенью отрывается по краям;
// - кольца из теней, набранные вручную: при 4–8 направлениях на углах букв видны зубцы.
// Обводка SVG-текста (stroke + paintOrder + strokeLinejoin="round") разрешена.
import fs from 'node:fs';
import path from 'node:path';

/** Сколько теней без размытия написано вручную: «x y 0 цвет». Одна — это просто тень. */
const hardShadows = value => (value.match(/(?:^|,)\s*-?[\d.]+(?:px|em)?\s+-?[\d.]+(?:px|em)?\s+0(?:px)?\s/g) ?? []).length;

export function outlineProblems(text) {
  const src = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  if (/-webkit-text-stroke|WebkitTextStroke/.test(src)) out.push('-webkit-text-stroke');
  for (const [, value] of src.matchAll(/(?:text-shadow|textShadow)\s*:\s*([^;}]+)/g)) {
    if (hardShadows(value.replace(/^['"`]/, '')) > 1) out.push('кольцо из теней, набранное вручную');
  }
  return out;
}

export function outlineFailures(dir, skip) {
  const out = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    const p = path.join(f.parentPath, f.name);
    if (!f.isFile() || p === skip || !/\.(css|tsx?)$/.test(f.name) || p.includes(`${path.sep}engine${path.sep}`)) continue;
    for (const problem of outlineProblems(fs.readFileSync(p, 'utf8'))) {
      out.push(`${path.relative(path.dirname(dir), p).replace(/\\/g, '/')}: ${problem} — используйте var(--text-outline-…) из tokens.css`);
    }
  }
  return out;
}
