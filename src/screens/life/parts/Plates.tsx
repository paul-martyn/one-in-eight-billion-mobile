// Две плашки-сведения под полосой года (холст «Жизнь · шаги», шаг 4, 17.11): слева занятие — школа, работа или статус
// (≈ 2/3 ширины): подпись капсом тёмная, ниже текст обычным шрифтом, приглушённый, с заглавной буквы, в одну строку
// (длинный — «…»); справа деньги (≈ 1/3): общий кошелёк (ui/Wallet, 26.12), долг — красный. Возраста здесь нет — он на полосе года. Плашки не нажимаются: без «губы», рамка как у журнала; значок 24 без
// подложки. Значения — из снимка (life), формул здесь нет.
import { t } from '../../../i18n';
import { PaleIcon } from '../../../ui/lifeIcons';
import { Wallet } from '../../../ui/Wallet';
import type { LifeVM } from '../../../adapters/viewModels';

const OCC = {
  school: { icon: <PaleIcon name="school" size={24} />, label: 'life.plate.school' },
  work: { icon: <PaleIcon name="work" size={24} />, label: 'life.plate.work' },
  status: { icon: <PaleIcon name="home" size={24} />, label: 'life.plate.status' },
} as const;

export function Plates({ life }: { life: LifeVM }) {
  const occ = OCC[life.occupation.kind];
  const money = life.money || '—';
  return (
    <ul className="lp" aria-label={t('life.plates')}>
      <li className="lp__plate lp__plate--occ">
        <span className="lp__icon" aria-hidden="true">{occ.icon}</span>
        <span className="lp__text">
          <span className="lp__label">{t(occ.label)}</span>
          <span className="lp__occ">{life.occupation.text || '—'}</span>
        </span>
      </li>
      <li className="lp__money">
        <Wallet value={money} width={86} />
      </li>
    </ul>
  );
}
