// Зелёная кнопка переброса 64 × 64 (RollCute / CertCute холста): стрелка по кругу и в
// язычке снизу — сколько бесплатных перебросов осталось, а когда их нет — значок рекламы
// (переброс за рекламу; пока рекламы нет, он тоже работает). На рулетке перебрасывается
// всё рождение, на свидетельстве — ребёнок в той же стране.
import type { ButtonHTMLAttributes } from 'react';
import { t } from '../../i18n';
import { Tongue } from '../../ui/frame/parts';
import { GameIcon } from '../../ui/gameIcons';
import { AdGlyph } from '../../ui/meta/metaIcons';
import { useRerolls } from './rerolls';

export function RerollButton({ className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const rerolls = useRerolls();
  return (
    <button type="button" className={`side-btn side-btn--green ${className}`} aria-label={rerolls > 0 ? t('roll.again', { n: rerolls }) : t('roll.againAd')} {...rest}>
      <GameIcon name="restart" size={34} />
      <Tongue side>{rerolls > 0 ? rerolls : <><AdGlyph width={17} /><small>{t('roll.ad')}</small></>}</Tongue>
    </button>
  );
}
