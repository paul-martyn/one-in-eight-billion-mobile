// Мета-слой мобильной версии в стиле HubCute: плашки энергии, долларов и
// кристаллов, цена новой жизни и кнопка «Be Born!» с ценой. Все значения — snapshot.meta (src/adapters/meta.ts); компоненты
// ничего не пересчитывают, кроме показа обратного отсчёта и «набегания» чисел.
// Счётчик целиком — кнопка: открывает магазин (onShop).
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { MetaView } from '../../adapters/meta';
import { t, formatNumber } from '../../i18n';
import { AdGlyph, BanknotesBig, BoltBig, BoltSmall, GemBig, PlusGlyph } from './metaIcons';
import { fitCount, type Field } from '../frame/fit';
import { fmtCountdown, useSecondsLeft } from './useMeta';
import { useTapBounce } from '../tapBounce';
import './meta.css';

const NUM = { format: formatNumber };
/** Число счётчика: место между иконкой и правым краем плашки; длинное число мельче. */
const VALUE_FIT: Field = [57, 18, 10];

/** Значок с плюсом и кнопка на весь счётчик (иконка, плюс, плашка) — туда, где его пополняют. При нажатии и когда в счётчик что-то прилетело (bump, pop), пружинит только значок. */
function GetMore({ label, onPress, bump = 0, pop = false, children }: { label: string; onPress: () => void; bump?: number; pop?: boolean; children: ReactNode }) {
  const tap = useTapBounce(), { bounce } = tap;
  useEffect(() => { if (bump) bounce(); }, [bump, bounce]);
  useEffect(() => { if (pop) bounce(); }, [pop, bounce]);
  return (
    <>
      <span className={`meta-icon ${tap.className}`}>{children}<PlusGlyph /></span>
      <button type="button" className="meta-more" aria-label={label} onPointerDown={tap.onPointerDown} onClick={onPress} />
    </>
  );
}

/** Энергия «n/max» (role=meter) и «+1 in mm:ss», пока она восстанавливается. */
export function EnergyPill({ meta, progress = 1, onShop }: { meta: MetaView; progress?: number; onShop: () => void }) {
  const left = useSecondsLeft(meta.nextRefillAt);
  const shown = Math.round(meta.energy * progress);
  return (
    <div className="meta-slot" data-meta-slot="energy">
      <div
        className="meta-pill"
        role="meter"
        aria-label={t('hub.meta.energy')}
        aria-valuemin={0}
        aria-valuemax={meta.max}
        aria-valuenow={meta.energy}
        aria-valuetext={t('hub.meta.energyValue', { n: meta.energy, max: meta.max })}
      >
        <span className="k-os meta-pill__value" aria-hidden="true" style={{ fontSize: fitCount(`${meta.energy}/${meta.max}`, VALUE_FIT) }}>{shown}/{meta.max}</span>
      </div>
      <GetMore label={t('hub.meta.getEnergy')} onPress={onShop}><BoltBig /></GetMore>
      {left != null && <span className="meta-refill">{t('hub.meta.refill', { time: fmtCountdown(left) })}</span>}
    </div>
  );
}

/**
 * Доллары или кристаллы: значение из снимка (награды за прожитые жизни).
 * shown — показываемое число во время «досчёта» после Claim (читалке всегда
 * говорится точное значение снимка); pop — награда зачислена, значок пружинит.
 */
export function CurrencyPill({ kind, value, progress = 1, shown, pop = false, bump = 0, onShop }: { kind: 'dollars' | 'gems'; value: number; onShop: () => void; progress?: number; shown?: number; pop?: boolean; bump?: number }) {
  const display = NUM.format(Math.round(shown ?? value * progress));
  const exact = NUM.format(value);
  return (
    <div className="meta-slot" data-meta-slot={kind}>
      <p className="meta-pill">
        <span className="sr-only">{t(kind === 'dollars' ? 'hub.meta.dollarsValue' : 'hub.meta.gemsValue', { n: exact })}</span>
        <span className="k-os meta-pill__value" aria-hidden="true" style={{ fontSize: fitCount(exact, VALUE_FIT) }}>{display}</span>
      </p>
      <GetMore label={t(kind === 'dollars' ? 'hub.meta.getDollars' : 'hub.meta.getGems')} onPress={onShop} bump={bump} pop={pop}>{kind === 'dollars' ? <BanknotesBig /> : <GemBig />}</GetMore>
    </div>
  );
}

/**
 * Ряд из трёх плашек верхней панели хаба. counts — показываемые доллары и
 * кристаллы, пока награда «долетает» и досчитывается (null — значения снимка);
 * pop — у обеих валют пружинит значок. Цель полёта — [data-meta-slot] .meta-pill.
 * bump — сколько лиц поймано на планете: значок пружинит при каждом новом.
 */
export function MetaBar({ meta, progress = 1, counts = null, pop = false, bump, onShop, className = '' }: {
  meta: MetaView; onShop: () => void; progress?: number; counts?: { dollars: number; gems: number } | null; pop?: boolean; bump?: { coin: number; gem: number }; className?: string;
}) {
  return (
    <div className={`meta-bar ${className}`} role="group" aria-label={t('hub.meta.bar')}>
      <EnergyPill meta={meta} progress={progress} onShop={onShop} />
      <CurrencyPill kind="dollars" value={meta.dollars} progress={progress} shown={counts?.dollars} pop={pop} bump={bump?.coin} onShop={onShop} />
      <CurrencyPill kind="gems" value={meta.gems} progress={progress} shown={counts?.gems} pop={pop} bump={bump?.gem} onShop={onShop} />
    </div>
  );
}

/** Формат чисел мета-слоя (как в плашках). */
export const fmtMeta = (n: number) => NUM.format(n);

/** Цена новой жизни: число и молния, без энергии — реклама (для читалки — словами). */
export function CostBadge({ cost, ad = false }: { cost: number; ad?: boolean }) {
  return (
    <span className="meta-cost">
      <span aria-hidden="true">{ad ? t('roll.ad') : cost}</span>
      {ad ? <AdGlyph /> : <BoltSmall />}
      <span className="sr-only">{ad ? t('hub.meta.byAd') : t('hub.meta.cost', { n: cost })}</span>
    </span>
  );
}

/** Жёлтая кнопка новой жизни с ценой вместо стрелки (HubCute «Be Born!»). */
export function BornButton({ label, cost, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; cost: number | null }) {
  return (
    <button type="button" className={`chunky chunky--yellow meta-born ${className}`} {...rest}>
      <span className="k-o chunky__label">{label}</span>
      {cost != null && <CostBadge cost={cost} />}
    </button>
  );
}
