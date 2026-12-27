// Лицо малыша — запасная картинка портрета (экран шансов рождения).
// Рисунок — из макетов StartCute / GlobeLive.

export function BabyGlyph({ size = 40 }: { size?: number }) {
  return (
    <svg className="glyph" width={size} height={size} viewBox="5 6.5 30 30" aria-hidden="true">
      <circle cx="20" cy="22" r="13" fill="#ffe0c2" stroke="#7b4b2a" strokeWidth="2" />
      <path d="M20.5 9.6c-2.6-.4-4.4 1.4-3.6 3.3.7 1.5 2.9 1.4 3.2-.2" fill="none" stroke="#7b4b2a" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M13.8 22.2q2.1-2.4 4.2 0M22 22.2q2.1-2.4 4.2 0" fill="none" stroke="#5a3418" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="13" cy="26" rx="2.5" ry="1.6" fill="#ff9fb0" />
      <ellipse cx="27" cy="26" rx="2.5" ry="1.6" fill="#ff9fb0" />
      <path d="M17.4 27.4q2.6 2.2 5.2 0" fill="none" stroke="#5a3418" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
