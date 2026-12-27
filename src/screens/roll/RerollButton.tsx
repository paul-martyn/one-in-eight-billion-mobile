// Зелёная кнопка переброса 64 × 64 (RollCute / CertCute холста): стрелка по кругу и
// кружок в правом верхнем углу — сколько бесплатных перебросов осталось, а когда их нет — один значок рекламы
// (переброс за рекламу; пока рекламы нет, он тоже работает). На рулетке перебрасывается
// всё рождение, на свидетельстве — ребёнок в той же стране.
import type { ButtonHTMLAttributes } from 'react';
import { t } from '../../i18n';
import { GameIcon } from '../../ui/gameIcons';
import { AdGlyph } from '../../ui/meta/metaIcons';
import { useRerolls } from './rerolls';

export function RerollButton({ className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const rerolls = useRerolls();
  return (
    <button type="button" className={`side-btn side-btn--green ${className}`} aria-label={rerolls > 0 ? t('roll.again', { n: rerolls }) : t('roll.againAd')} {...rest}>
      <GameIcon name="restart" size={34} />
      <span className="side-btn__n" aria-hidden="true">{rerolls > 0 ? rerolls : <AdGlyph width={20} />}</span>
    </button>
  );
}
