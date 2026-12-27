// Сводка о стране под планетой (RollCute холста): четыре силуэта — срок жизни, доход,
// школа, безопасность — заполняются снизу вверх, справа клевер «удача рождения» (их
// среднее). Тап по силуэту увеличивает его, подсвечивает и открывает пояснение над
// панелью; ещё один тап или тап мимо — закрывает. Та же сводка — на странице страны в хабе.
import { useEffect, useState, type CSSProperties } from 'react';
import { t } from '../../i18n';
import { fitSize, useFontsReady, type Field } from '../../ui/frame/fit';
import { SCALE_KEYS, summarize, type Land, type ThreatKind, type TipKey } from './luck';
import { MINI } from '../../ui/miniIcons';
import { SumGauge, SumIcon, warmSumIcons } from './SumIcon';
import './summary.css';

/** Значки угроз у шкалы безопасности: война, ВИЧ, малярия, опасные улицы. */
const THREAT: Record<ThreatKind, string> = { war: MINI.war, hiv: MINI.hiv, mal: MINI.malaria, crime: MINI.crime };

const VALUE_FIT: Field = [52, 13.5, 9.5];
const NAME_FIT: Field = [64, 10.5, 9];
/** Где стрелка пояснения: середины четырёх силуэтов и клевера (от левого края панели). */
const ARROW: Record<TipKey, number> = { life: 35, money: 90, school: 145, safety: 200, luck: 292.5 };

/**
 * land — страна; shown — сводка на экране (силуэты заполняются при появлении);
 * fast — бросок ускорили тапом: заполнение быстрое.
 */
export function Summary({ land, shown, fast = false, style, className = '', fallback }: {
  land: Land | null; shown: boolean; fast?: boolean; style?: CSSProperties; className?: string; fallback?: string;
}) {
  useFontsReady();
  useEffect(warmSumIcons, []);
  const [tip, setTip] = useState<TipKey | null>(null);
  const [open, setOpen] = useState(false);
  const sum = summarize(land);
  // Новая страна или уход сводки закрывают пояснение.
  useEffect(() => { setOpen(false); }, [land?.iso, shown]);
  const tap = (k: TipKey) => { if (open && tip === k) setOpen(false); else { setTip(k); setOpen(true); } };
  const tipOn = !!sum && open && shown && tip != null;
  const info = sum && tip ? sum.tip(tip) : null;
  const fillT = fast ? '0.45s' : '0.9s';

  return (
    <>
      {tipOn && <button type="button" className="sum-veil" tabIndex={-1} aria-label={t('sum.close')} onClick={() => setOpen(false)} />}
      <section className={`sum ${className}`} style={style} aria-label={sum?.say} data-shown={shown || undefined} data-fast={fast || undefined}>
        {sum ? (
          <>
            <div className="sum-tip" role="note" data-hit="" data-open={tipOn || undefined} style={{ transformOrigin: `${tip ? ARROW[tip] : 35}px 100%` }} onClick={() => setOpen(false)}>
              <div className="sum-tip__head">
                {tip && <SumIcon k={tip} tier={sum.tier} size={26} />}
                <b className="sum-tip__title">{info?.title}</b>
                <b className="sum-tip__value">{info?.value}</b>
              </div>
              <p className="sum-tip__body">{info?.body}</p>
              <p className="sum-tip__more">{info?.more}</p>
              <svg className="sum-tip__arrow" width="22" height="13" viewBox="0 0 22 13" aria-hidden="true" style={{ left: tip ? ARROW[tip] : 35 }}>
                <path d="M0 -0.5H22V1L11 12L0 1Z" fill="#fffaf0" />
                <path d="M0 1L11 12L22 1" fill="none" stroke="#7b4b2a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="sum-row">
              <div className="sum-scales">
                {SCALE_KEYS.map((k, i) => {
                  const sc = sum.scales[k], sel = tipOn && tip === k;
                  const delay = fast ? 0.05 + i * 0.05 : 0.3 + i * 0.12;
                  return (
                    <button key={k} type="button" className="sum-item" data-on={sel || undefined} onClick={() => tap(k)} aria-label={sc.aria} aria-expanded={sel}>
                      <span className="sum-icon">
                        <i className="sum-glow" aria-hidden="true" />
                        <span className="sum-grow">
                          <SumGauge k={k} tier={sum.tier} size={40} share={shown ? sc.p : null} transition={`${fillT} cubic-bezier(.22,1,.36,1) ${delay.toFixed(2)}s`} />
                        </span>
                      </span>
                      <span className="sum-value">
                        {sc.value && <b style={{ fontSize: fitSize(sc.value, VALUE_FIT) }}>{sc.value}</b>}
                        {sc.threats.map(w => (
                          <img key={w.kind} src={THREAT[w.kind]} width={16} height={16} alt={w.label} title={w.label} draggable={false} />
                        ))}
                      </span>
                      <span className="sum-name" style={{ fontSize: fitSize(t(`sum.${k}`), NAME_FIT, 600) }}>{t(`sum.${k}`)}</span>
                    </button>
                  );
                })}
              </div>
              <i className="sum-rule" aria-hidden="true" />
              <button type="button" className="sum-item sum-item--luck" data-on={(tipOn && tip === 'luck') || undefined} onClick={() => tap('luck')} aria-label={sum.aria} aria-expanded={tipOn && tip === 'luck'}>
                <span className="sum-icon sum-icon--luck">
                  <i className="sum-glow" aria-hidden="true" />
                  <span className="sum-grow">
                    <SumGauge k="luck" tier={sum.tier} size={44} share={shown ? sum.luck : null} transition={`${fillT} cubic-bezier(.22,1,.36,1) ${fast ? '0.25s' : '1s'}`} />
                  </span>
                </span>
                <span className="sum-luck"><b style={{ color: sum.ink }}>{sum.n}</b><span>/100</span></span>
                <b className="sum-verdict" style={{ color: sum.ink }}>{sum.verdict}</b>
              </button>
            </div>
          </>
        ) : (
          <p className="sum-plain">{fallback}</p>
        )}
      </section>
    </>
  );
}
