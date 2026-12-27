// «2 · Birth roll» (RollCute холста, вариант F): планета крупно посередине; палец
// «смахивает» пунктирную орбиту, и слова «каждое рождение — бросок костей» объезжают
// планету. Spin! (или смахнуть саму планету) запускает бросок: планета крутится и
// останавливается на стране рождения, приближается к ней одним движением, ставит
// булавку с местом; поднимается сводка о стране, на месте Spin! — Meet me!, рядом —
// переброс. Тап во время вращения ускоряет его.
// Страна уже выбрана core (startLife) до открытия экрана: планета получает её как
// «судьбу» (PlanetStage) и только показывает результат. Переброс — новая жизнь без
// энергии (adapter.rerollLife). «Назад», пока планету не крутили, отменяет рождение и возвращает
// в меню вместе с энергией (adapter.cancelBirth). Планета общая, под экраном; экран слушает её шину.
import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../../i18n';
import { gestureId, useAdapter, useSnapshot } from '../../adapters/useGame';
import { rollVM } from '../../adapters/vm/roll';
import { Frame, useFrame } from '../../ui/frame/Frame';
import { useFontsReady } from '../../ui/frame/fit';
import { CtaButton } from '../../ui/frame/parts';
import { useReducedMotion } from '../../ui/motionPrefs';
import { usePeopleDrawn } from '../../ui/people/warm';
import { planetBus, usePlanetEvents } from '../../ui/planet/bus';
import { useBack } from '../../flow/useBack';
import { GameIcon } from '../../ui/gameIcons';
import { layRoll } from '../layouts';
import type { ScreenProps } from '../registry';
import { capFirst, fmtInt } from '../start/shared';
import type { Land } from './luck';
import { BOX, CYCLE, makeOrbit, ORBIT_ANGLE, ORBIT_START, orbitSpeed } from './orbitArt';
import { RerollButton } from './RerollButton';
import { spendReroll } from './rerolls';
import { Summary } from './Summary';
import './roll.css';

type Phase = 'idle' | 'spin' | 'landed' | 'revealed';
/** Сколько Meet me! ждёт рисунков семьи после начала жизни. */
const DRAWN_CAP_MS = 12000;
/** Кегль названия страны: помещается в 330 (RollCute nameSize). */
const nameSize = (name: string) => Math.max(28, Math.min(52, Math.floor(330 / Math.max(1, [...name].length * 0.58))));

export function RollScreen({ nav, active }: ScreenProps) {
  const adapter = useAdapter();
  const snap = useSnapshot();
  const frame = useFrame();
  const reduced = useReducedMotion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => (snap.status === 'ready' && snap.lifePhase === 'birth' ? adapter.view(rollVM) : null), [adapter, snap.status, snap.lifePhase, snap.lifeSeq]);
  const L = layRoll(frame);
  // Рождение открывается сразу с людьми: Meet me! ждёт и сопутствующие жизни, и рисунки семьи.
  const drawn = usePeopleDrawn(DRAWN_CAP_MS);
  const canMeet = snap.companionsReady && drawn;
  const [phase, setPhase] = useState<Phase>('idle');
  const [center, setCenter] = useState('');
  const [land, setLand] = useState<Land | null>(null);
  const [touched, setTouched] = useState(false);
  const [fast, setFast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(false);

  usePlanetEvents((type, p) => {
    if (type === 'touch') setTouched(true);
    else if (type === 'hurry') setFast(true);
    else if (type === 'roll') {
      setPhase('spin'); setCenter(''); setLand(null); setFast(false);
      // Сокращённое движение: бросок сразу доигрывается (как после тапа).
      if (reduced) planetBus.emit('cmd', 'hurry');
    } else if (type === 'center') setCenter(String(p ?? ''));
    else if (type === 'land') { setPhase('landed'); setLand(p as Land); }
    else if (type === 'dive' && p === 'in') setPhase('revealed');
    else if (type === 'dive' && p === 'out') { setPhase('idle'); setLand(null); setCenter(''); setTouched(false); }
  }, active);

  const idle = phase === 'idle';
  const landed = phase === 'landed' || phase === 'revealed';
  const revealed = phase === 'revealed';
  // Название страны — из core (историческое для жизней в прошлом); пока планета крутится — страна под её серединой.
  const country = landed ? capFirst(data?.country ?? land?.short ?? '') : phase === 'spin' ? capFirst(center) : '';
  const ready = !!data && snap.status === 'ready';

  const spin = () => { if (active && ready && idle) planetBus.emit('cmd', 'spin'); };
  // Главное меню — хаб, а до первой прожитой жизни — старт.
  const onBack = () => {
    if (!active || busy || left || !idle || !adapter.cancelBirth(gestureId())) return;
    setLeft(true);
    const s = adapter.getSnapshot();
    nav.go({ id: s.resume || s.pastLives.length || s.meta?.pendingReward ? 'hub' : 'start' });
  };
  useBack(onBack, { enabled: active && idle && !left });
  const opening = useRef(false);
  const onMeet = () => {
    if (!active || busy || opening.current || !canMeet) return;
    opening.current = true;
    if (adapter.revealCertificate(gestureId())) nav.go({ id: 'certificate', filled: false });
    else opening.current = false;
  };
  // Переброс: сначала команда (новая жизнь и новая «судьба» планеты), затем планета отъезжает.
  const reroll = async () => {
    if (!active || busy || opening.current) return;
    setBusy(true);
    const ok = await adapter.rerollLife(gestureId(), adapter.getSnapshot().lifeSeq);
    setBusy(false);
    if (!ok) return;
    spendReroll();
    setPhase('idle'); setLand(null); setCenter(''); setTouched(false);
    planetBus.emit('cmd', 'reroll');
  };

  const oneIn = data && data.shareOneIn > 0
    ? data.pastYear != null
      ? t(data.byPopulation ? 'roll.oneInPopPast' : 'roll.oneInBirthsPast', { year: data.pastYear, n: fmtInt(data.shareOneIn), pct: data.share })
      : t(data.byPopulation ? 'roll.oneInPop' : 'roll.oneInBirths', { n: fmtInt(data.shareOneIn), pct: data.share })
    : '';
  const size = nameSize(country);

  return (
    <main className="pscreen over-planet rl" data-phase={phase} data-fast={fast || undefined}>
      <Frame>
        <p className="rl-label" data-on={landed || undefined} style={{ top: L.label }}>{landed ? t('roll.bornIn') : t('roll.where')}</p>
        <p className="rl-name" aria-hidden="true" data-on={landed || undefined} style={{ top: L.name, fontSize: size }}>{country}</p>
        <p className="sr-only" role="status">{landed && data ? t('roll.status', { place: data.placeFull }) : !ready ? t('roll.loading') : ''}</p>

        <OrbitHint cx={L.planet.cx} cy={L.planet.cy} k={L.k} shown={idle} hand={idle && !touched} still={reduced} />

        <Summary land={land} shown={revealed} fast={fast} style={{ bottom: L.summaryBottom }} fallback={oneIn} />

        <CtaButton className="rl-cta rl-first rl-spin" style={{ top: L.cta }} label={t('roll.spin')} aria-label={t('roll.spinLabel')} onClick={spin} disabled={!ready && !left} tabIndex={idle ? 0 : -1} />
        <button type="button" className="side-btn rl-first rl-back" style={{ top: L.cta + 3 }} onClick={onBack} disabled={busy} aria-label={t('roll.back')} tabIndex={idle ? 0 : -1}>
          <GameIcon name="back" size={32} />
        </button>
        <CtaButton className="rl-cta rl-meet" style={{ top: L.cta }} label={t('roll.meet')} onClick={onMeet} disabled={!canMeet || busy} aria-busy={!canMeet || undefined} tabIndex={revealed ? 0 : -1} />
        <RerollButton className="rl-again" style={{ top: L.cta + 3 }} onClick={reroll} disabled={busy} tabIndex={revealed ? 0 : -1} />
        <p className="rl-wait" role="status" style={{ top: L.cta + 102 }}>{revealed && !canMeet ? t('roll.waitComps') : ''}</p>
      </Frame>
    </main>
  );
}

/** Подсказка гаснет столько (roll.css), и всё это время продолжает вращаться — всё быстрее, до SPIN_AWAY рад/мс. */
const HINT_OUT_MS = 320, SPIN_AWAY = 0.007;

/** Палец-подсказка в момент c цикла: появляется слева на орбите, «нажимает» и быстро смахивает вправо. */
function moveHand(el: HTMLElement | null, c: number) {
  if (!el) return;
  let u = 0.96, a = 0, tilt = 0, sc = 1;
  if (c < 420) {
    const q = c / 420; a = q; u = 0.04; sc = 1.12 - 0.22 * q; tilt = -4 - 6 * q;
  } else if (c < 900) {
    const q = (c - 420) / 480, e = q * q * (3 - 2 * q);
    u = 0.04 + 0.92 * e; a = 1 - Math.max(0, (q - 0.55) / 0.45); sc = 0.9; tilt = -10 + 34 * e;
  }
  const v = 1 - u;
  const x = v * v * 77.8 + 2 * v * u * 196.5 + u * u * 315.2;
  const y = v * v * 446.3 + 2 * v * u * 478.1 + u * u * 446.3;
  el.style.opacity = a.toFixed(3);
  el.style.transform = `translate(${(x - 18).toFixed(1)}px, ${(y - 5.6).toFixed(1)}px) rotate(${tilt.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
}

/**
 * Орбита вокруг планеты с надписью и пальцем-подсказкой: палец «смахивает» орбиту, она делает круг,
 * плавно замедляется и дальше медленно плывёт до следующего взмаха, не останавливаясь (orbitArt.ts).
 * Когда бросок начался, она разгоняется вместе с планетой и гаснет. Координаты — макета (планета 368
 * с центром 196,5 × 386); группа сдвинута и сжата под место планеты.
 */
function OrbitHint({ cx, cy, k, shown, hand, still }: { cx: number; cy: number; k: number; shown: boolean; hand: boolean; still: boolean }) {
  const root = useRef<HTMLDivElement | null>(null);
  const [up, setUp] = useState(false); // первый кадр — скрыта, дальше проявляется переходом (roll.css)
  useEffect(() => setUp(shown), [shown]);
  const on = useRef(shown);
  on.current = shown;
  const frame = useFrame();
  const fonts = useFontsReady();
  const text = t('roll.orbit');
  const scale = Math.max(2, Math.min(3, (window.devicePixelRatio || 1) * frame.k * k));
  useEffect(() => {
    const canvas = root.current?.querySelector('canvas');
    if (!canvas) return;
    const paint = makeOrbit(canvas, text, scale);
    paint(ORBIT_ANGLE);
    if (still) return;
    const handEl = root.current!.querySelector<HTMLElement>('.rl-hand');
    let raf = 0, last = 0, clock = ORBIT_START, angle = ORBIT_ANGLE, speed = orbitSpeed(clock), gone = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(40, now - last) : 0;
      last = now;
      if (!on.current) {
        // Бросок начался: орбита разгоняется вслед за планетой, пока гаснет, и ждёт следующего раза.
        if (gone >= HINT_OUT_MS) return;
        gone += dt;
        speed += (SPIN_AWAY - speed) * Math.min(1, dt / 160);
        if (gone >= HINT_OUT_MS) { clock = ORBIT_START; angle = ORBIT_ANGLE; speed = orbitSpeed(clock); }
      } else {
        gone = 0;
        clock = (clock + dt) % CYCLE;
        speed += (orbitSpeed(clock) - speed) * Math.min(1, dt / 60);
        moveHand(handEl, clock);
      }
      angle = (angle + speed * dt) % (Math.PI * 2);
      paint(angle);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [still, text, scale, fonts]);

  return (
    <div ref={root} className="rl-orbit" aria-hidden="true" data-on={up || undefined} style={{ transform: `translate(${cx}px, ${cy}px) scale(${k}) translate(-196.5px, -386px)` }}>
      <canvas className="rl-orbit__art" style={{ left: BOX.x, top: BOX.y, width: BOX.w, height: BOX.h }} />
      <div className="rl-hand-box" data-on={hand || undefined}>
        <div className="rl-hand">
          <svg width="40" height="40" viewBox="0 0 24 24">
            <path d="M9 11V5.5a1.8 1.8 0 0 1 3.6 0V11M12.6 10.2a1.8 1.8 0 0 1 3.6 0V12M16.2 11a1.8 1.8 0 0 1 3.6 0v3.5c0 3.6-2.6 6.5-6.2 6.5h-1c-2.2 0-3.6-.9-4.9-2.5L4.6 14.8a1.7 1.7 0 0 1 2.6-2.2L9 14.5V11" fill="#fffaf0" stroke="#5a3418" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
