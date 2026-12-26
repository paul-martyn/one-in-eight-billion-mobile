// Рисунки экрана решений: животные, кубик, Земля. Один контур и толщина, поле 32 × 32. Когда у животных появятся
// такие же персонажи, как у людей, они встанут на место этих рисунков (PetArt).

const PETS: Record<string, string> = {
  dog: '<path d="M8 9c-4 0-5.5 4-5 9 .2 2 3.5 2 4.5 0z" fill="#a86a3c"/><path d="M24 9c4 0 5.5 4 5 9-.2 2-3.5 2-4.5 0z" fill="#a86a3c"/><path d="M16 6c6 0 9 4 9 10s-4 11-9 11-9-5-9-11 3-10 9-10z" fill="#e9b27a"/><ellipse cx="16" cy="20.5" rx="5" ry="4.5" fill="#fff3d6" stroke="none"/><path d="M14 18h4l-2 2.4z" fill="var(--color-ink)"/><path d="M16 20.5v2q-2 1.5-3.5 0M16 22.5q2 1.5 3.5 0" fill="none" stroke-width="1.5"/><path d="M12 13.8v.4M20 13.8v.4" stroke-width="3"/>',
  cat: '<path d="M5.5 14V4.5L12 8.5h8l6.5-4V14c1 8-4 13-10.5 13S4.5 22 5.5 14z" fill="#ffbf73"/><path d="M16 9v3.5M12.5 9.2v2M19.5 9.2v2" fill="none" stroke="#d98234"/><path d="M11.5 16v.6M20.5 16v.6" stroke-width="3"/><path d="M14.8 19.5h2.4L16 21z" fill="#ff6f8a" stroke-width="1.2"/><path d="M16 21q-1.5 2-3 .8M16 21q1.5 2 3 .8M3 18l4 .6M29 18l-4 .6" fill="none" stroke-width="1.3"/>',
  pk_f: '<path d="M20 16l8-6v12z" fill="#ff9a4d"/><path d="M3 16c3-6 8-8 12-7s6 4 7 7c-1 3-3 6-7 7s-9-1-12-7z" fill="#ffbf73"/><path d="M8.5 14.5v.4" stroke-width="2.8"/>',
  pk_h: '<circle cx="8" cy="9" r="3.5" fill="#ffb59d"/><circle cx="24" cy="9" r="3.5" fill="#ffb59d"/><ellipse cx="16" cy="18" rx="12" ry="10.5" fill="#ffd3a0"/><path d="M11.5 16v.4M20.5 16v.4" stroke-width="3"/><path d="M14.8 19.5h2.4L16 21z" fill="#ff6f8a" stroke-width="1.2"/>',
  pk_b: '<path d="M11 6c6-3 12 1 12 9 0 7-4 11-9 13l-3-8c-4-3-4-11 0-14z" fill="#7fd06a"/><path d="M9 11c-4 0-5 4-3 7 1-2 3-3 5-3z" fill="#ffcf6b"/><path d="M14 10.5v.4" stroke-width="2.8"/><path d="M23 15c0 5-3 8-6 9" fill="none"/>',
  pk_r: '<path d="M11 14C7 6 9 2 11 2s4 5 3.5 11zM21 14c4-8 2-12 0-12s-4 5-3.5 11z" fill="#fff"/><ellipse cx="16" cy="20" rx="9.5" ry="8.5" fill="#fff"/><path d="M12.5 18.5v.4M19.5 18.5v.4" stroke-width="2.8"/><path d="M15 22h2l-1 1.2z" fill="#ff6f8a" stroke-width="1.2"/>',
};
export const isPet = (k: string) => k in PETS;

const Art = ({ size, art }: { size: number; art: string }) => (
  <svg
    className="dc-art" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"
    stroke="var(--color-ink)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"
    dangerouslySetInnerHTML={{ __html: art }}
  />
);

export const PetArt = ({ k, size }: { k: string; size: number }) => <Art size={size} art={PETS[k] ?? ''} />;
export const DiceArt = ({ size }: { size: number }) => <Art size={size} art='<rect x="5" y="5" width="22" height="22" rx="6" fill="#fff"/><path d="M11 11v.1M21 11v.1M16 16v.1M11 21v.1M21 21v.1" stroke-width="4"/>' />;

const LAND = 'M3 11c4-3 7-1 10-2s3-4 7-3 4 5 2 7-5 1-6 4 2 5-1 8-5 0-5-3-2-3-4-5-5-4-3-6zM27 19c3-1 6 0 6 3s-3 5-5 4-3-6-1-7z';
/**
 * Земля: суша плывёт по кругу (сдвиг на 36 — ширина рисунка суши). Плывёт готовая полоса суши в круглом окошке, а не
 * часть SVG: иначе рисунок пересобирался бы каждый кадр, пока открыт вопрос.
 */
export const GlobeArt = () => (
  <span className="dc-earth" aria-hidden="true">
    <svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="13.5" fill="#6cc6ee" /></svg>
    <span className="dc-earth__window">
      <svg className="dc-globe__land" width="70" height="26" viewBox="4 4 70 26" fill="var(--color-cta-green)" stroke="#4c8f2a" strokeWidth="1">
        <path d={LAND} /><path d={LAND} transform="translate(36 0)" />
      </svg>
    </span>
    <svg width="34" height="34" viewBox="0 0 34 34">
      <path d="M8.5 11.5q3-5 8-5.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".8" />
      <circle cx="17" cy="17" r="13.5" fill="none" stroke="var(--color-ink)" strokeWidth="2" />
    </svg>
  </span>
);

const BANG = 'M7 3.5h10a2.6 2.6 0 0 1 2.6 2.8l-1.3 14.6a3 3 0 0 1-3 2.7H8.7a3 3 0 0 1-3-2.7L4.4 6.3A2.6 2.6 0 0 1 7 3.5ZM7.4 29.4a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0-9.2 0Z';
/** Восклицательный знак наклейкой: красный, белая кайма, тёмный контур. «У Земли есть справка». */
export const BangSticker = () => (
  <svg width="15" height="22.5" viewBox="0 0 24 36" strokeLinejoin="round" aria-hidden="true">
    <path d={BANG} fill="none" stroke="var(--color-ink)" strokeWidth="9" />
    <path d={BANG} fill="none" stroke="var(--color-white)" strokeWidth="5" />
    <path d={BANG} fill="#e8452c" />
    <path d="M8.6 7H12" stroke="var(--color-white)" strokeOpacity="0.75" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/** Значок сноски: пояснение, а не статистика (у неё в журнале столбики). */
export const NoteGlyph = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" /><path d="M12 11v5.5M12 7.3v.2" />
  </svg>
);
