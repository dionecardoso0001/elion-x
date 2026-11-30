// Honda CG 160 · Motor 4 Tempos, the explorer film: the engine (engine.js) on the pale studio (stage.js) under the
// overlay (console.js). The crank runs at engine speed × playback (1/40: 1,400 rpm turns 210° a second on screen).
// An operator looks down the crank axis, isolates the cylinder, closes in on the valve train, opens the throttle to
// 4,800 rpm, walks round to the side, takes the engine apart and puts it back together. Every beat comes from
// ../cg160-film/timeline.json, which the score reads too. A pure function of t.
import TL from '../cg160-film/timeline.json';
import {CAMS, createConsole, RPM_MAX} from './console.js';
import {CAM_Y, CHAIN_Z, layers, ROCK_Y, SCALE} from './engine.js';
import {E, piston, psi} from './kin.js';
import {createStage} from './stage.js';

const B = TL.beats;
export const SCRIPT = [
  {t: 0, cam: 'open'},
  {t: B.front, cam: 'front'},
  {t: B.section, cut: 'section'},
  {t: B.cyl, cam: 'cyl'},
  {t: B.glass, cut: 'glass'},
  {t: B.head, cam: 'head'},
  {t: B.throttle, rpm: [1400, 4800, 1.4]},
  {t: B.side, cam: 'side'},
  {t: B.apart, explode: [1, 2.6]},
  {t: B.apart + 0.2, cam: 'apart'},
  {t: B.together, explode: [0, 2.2]},
  {t: B.hero, cam: 'hero'},
];
export const DURATION = TL.duration;
export const DEFAULTS = {duration: DURATION, fps: 60, theme: 'light', hud: {enabled: false, title: 'cg160', subtitle: ''}, director: {enabled: false}, watermark: ''};
export const PLAY = 40; // playback divider: 1/40 speed
export const TH0 = 560; // the film opens in the compression stroke, the first combustion 0.8 s in
const D2R = Math.PI / 180;
const W = (v) => v * SCALE;
const smoother = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * u * (u * (u * 6 - 15) + 10);
};
const ss = (a, b, t) => smoother((t - a) / (b - a));

// ------------------------------------------------------------ engine speed, the crank angle, the explode
const RPM_EV = SCRIPT.find((e) => e.rpm);
export const rpmAt = (t) => RPM_EV.rpm[0] + (RPM_EV.rpm[1] - RPM_EV.rpm[0]) * ss(RPM_EV.t, RPM_EV.t + RPM_EV.rpm[2], t);
const DT = 1 / 240;
const TH = [];
{
  let th = TH0;
  for (let t = 0; t <= DURATION + 1; t += DT) {
    TH.push(th);
    th += ((rpmAt(t + DT / 2) / 60) * 360 * DT) / PLAY;
  }
}
export const thetaAt = (t) => {
  const u = Math.max(0, Math.min(TH.length - 2, t / DT));
  const i = Math.floor(u);
  return TH[i] + (TH[i + 1] - TH[i]) * (u - i);
};
/** the cut in force at t: the section opens the crank plane in the front and cylinder views */
export const cutAt = (t) => SCRIPT.filter((e) => e.cut && e.t <= t).pop()?.cut ?? 'glass';
const EXP = SCRIPT.filter((e) => e.explode);
export const explodeAt = (t) => {
  let v = 0;
  for (const e of EXP) if (t >= e.t) v += (e.explode[0] - v) * ss(e.t, e.t + e.explode[1], t);
  return v;
};

// ------------------------------------------------------------ views (degrees, metres), each a function of u, the seconds since it came on
const MID = W(105);
export const VIEW_FN = {
  // the opening: a slow turn round the whole engine, pushing in a little
  open: (u) => {
    const k = smoother(u / 3.6);
    return {tx: 0, ty: MID, tz: 0, az: 22 + 40 * k, el: 12 + 8 * k, d: 1.95 - 0.22 * k, sx: -40, sy: 8};
  },
  hero: (u) => ({tx: 0, ty: MID, tz: 0, az: 40 + 4 * u, el: 18, d: 1.72, sx: -40, sy: 8}),
  // down the crank axis: the slider-crank in its own plane
  front: (u) => ({tx: 0, ty: MID + 0.01, tz: 0, az: 3 + 2 * u, el: 7, d: 1.8, sx: -40, sy: 6}),
  side: (u) => ({tx: 0, ty: MID, tz: 0, az: 92 - 4 * u, el: 10 + u, d: 1.92, sx: -40, sy: 8}),
  // the valve train high in the frame, so the chamber below it stays clear of the four-stroke strip
  head: (u) => ({tx: 0, ty: W(CAM_Y - 4), tz: 0, az: 14 + 4 * u, el: 14, d: 0.98, sx: -40, sy: -80}),
  cyl: (u) => ({tx: 0, ty: W(E.deck - 50), tz: 0, az: 22 + 5 * u, el: 6, d: 1.2, sx: -40, sy: 10}),
  apart: (u) => ({tx: 0, ty: W(190), tz: 0, az: 30 + 5 * u, el: 14, d: 2.55, sx: -40, sy: 6}),
};
const VIEWS = SCRIPT.filter((e) => e.cam).map((e) => [e.t, e.cam]);
// a camera move: every parameter eased, the azimuth the short way round, backing off through a wide swing
export const camAt = (t, list = VIEWS) => {
  let i = 0;
  while (i < list.length - 1 && list[i + 1][0] <= t) i++;
  const view = (k, tt) => VIEW_FN[list[k][1]](tt - list[k][0]);
  const cur = view(i, t);
  if (i === 0) return cur;
  const k = ss(list[i][0], list[i][0] + 1.6, t);
  if (k >= 1) return cur;
  return blend(view(i - 1, t), cur, k);
};
function blend(a, b, k, backOff = true) {
  const o = {};
  for (const key in b) o[key] = key === 'az' ? a.az + ((((b.az - a.az + 540) % 360) - 180) * k) : a[key] + (b[key] - a[key]) * k;
  const swing = Math.min(1, Math.abs(((b.az - a.az + 540) % 360) - 180) / 90);
  if (backOff) o.d += Math.max(0, Math.max(a.d, b.d) + 0.6 * swing - o.d) * Math.sin(Math.PI * k);
  return o;
}
export const camName = (t) => {
  const v = VIEWS.filter(([t0]) => t0 <= t).pop()[1];
  return v === 'open' ? 'hero' : v;
};
export const viewStart = (t) => VIEWS.filter(([a]) => a <= t).pop()[0];
// isolate once the camera has closed in on the cylinder, and keep it until the next move has pulled back a little
export const soloAt = (t) => {
  const t0 = viewStart(t);
  const vi = VIEWS.findIndex(([a]) => a === t0);
  return (VIEWS[vi][1] === 'cyl' && t - t0 > 1.25) || (vi > 0 && VIEWS[vi - 1][1] === 'cyl' && t - t0 < 0.6);
};

// ------------------------------------------------------------ the operator's pointer
const REST = [[820, 470], [700, 430], [900, 520], [760, 380]];
export function makeCursor(ui) {
  const EV = SCRIPT.filter((e) => e.t > 0 && (e.rpm || e.explode || e.cut || CAMS.includes(e.cam))).map((e) => {
    if (e.rpm) return {t: e.t, spot: ui.speedKnob(e.rpm[0] / RPM_MAX), to: ui.speedKnob(e.rpm[1] / RPM_MAX), drag: e.rpm[2]};
    if (e.explode) return {t: e.t, spot: ui.spots.explode, drag: 0};
    if (e.cut) return {t: e.t, spot: ui.spots[e.cut], drag: 0};
    return {t: e.t, spot: ui.spots[e.cam], drag: 0};
  });
  const WP = [[0, 980, 640]];
  EV.forEach((e, i) => {
    WP.push([e.t - 0.16, ...e.spot]);
    if (e.drag) {
      for (let k = 0; k <= 12; k++) {
        const tt = e.t + (k / 12) * e.drag;
        WP.push([tt + 0.02, ...ui.speedKnob(rpmAt(tt) / RPM_MAX)]);
      }
      WP.push([e.t + e.drag + 0.3, ...e.to]);
    } else WP.push([e.t + 0.24, ...e.spot]);
    WP.push([e.t + e.drag + 1.6, ...REST[i % REST.length]]);
  });
  WP.sort((a, b) => a[0] - b[0]);
  return (t) => {
    let i = 0;
    while (i < WP.length - 2 && t > WP[i + 1][0]) i++;
    const [t0, x0, y0] = WP[i];
    const [t1, x1, y1] = WP[i + 1];
    const lin = t1 - t0 < 0.2;
    const k = lin ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : ss(t0, t1, t);
    const len = Math.hypot(x1 - x0, y1 - y0);
    const bow = lin ? 0 : Math.sin(Math.PI * k) * Math.min(24, len * 0.07);
    let press = false;
    let ring = 0;
    let rx = 0;
    let ry = 0;
    for (const e of EV) {
      if (t >= e.t - 0.07 && t < e.t + Math.max(0.09, e.drag + 0.1)) press = true;
      if (t >= e.t && t < e.t + 0.55) {
        ring = 1 - (t - e.t) / 0.55;
        [rx, ry] = e.spot;
      }
    }
    return {x: x0 + (x1 - x0) * k + (len ? (-(y1 - y0) / len) * bow : 0), y: y0 + (y1 - y0) * k + (len ? ((x1 - x0) / len) * bow : 0), press, ring, ringX: rx, ringY: ry};
  };
}

// ------------------------------------------------------------ the overlay's data for a frame
export function makeConsoleFrame(ui, st) {
  const P = (x, y, z) => st.project(W(x), W(y), W(z));
  // live: the page's own state (overlays, cut, playback, pause, isolate); absent in the film
  return (t, {th, cam, rpm, cursor, since, ex = 0, live}) => {
    const solo = live ? live.solo : soloAt(t);
    const callOn = live && !live.overlays.callouts ? 0 : 1;
    const vis = ss(1.1, 1.8, since) * callOn * (1 - smoother(ex / 0.15));
    const s = piston(th).s;
    const callouts = [];
    if (!solo && (cam === 'hero' || cam === 'side')) {
      callouts.push(
        {name: 'Comando de válvulas', sub: 'MEIA ROTAÇÃO DO VIRABREQUIM', at: P(0, CAM_Y, 14), label: [960, 138], w: 156, o: vis},
        {name: 'Corpo de borboleta', sub: 'INJEÇÃO PGM-FI', at: P(-108, E.deck + 26, 16), label: [318, 238], w: 128, o: vis},
        {name: 'Volante do magneto', sub: 'GERA A ENERGIA ELÉTRICA', at: P(-30, -40, -92), label: [1010, 660], w: 150, o: vis},
      );
    }
    if (!solo && cam === 'front') {
      callouts.push(
        {name: 'Pistão', sub: 'DIÂMETRO 57,3 MM', at: P(-24, s + 8, 30), label: [330, 300], w: 112, o: vis},
        {name: 'Biela', sub: 'LIGA PISTÃO E VIRABREQUIM', at: P(0, s * 0.45, 8), label: [330, 560], w: 150, o: vis},
      );
    }
    if (cam === 'head') {
      callouts.push(
        {name: 'Balancins', sub: 'O CAME EMPURRA, A VÁLVULA ABRE', at: P(-30, ROCK_Y + 3, -6), label: [318, 150], w: 170, o: vis},
        {name: 'Comando de válvulas', sub: 'MEIA ROTAÇÃO DO VIRABREQUIM', at: P(10, CAM_Y - 6, 8), label: [990, 560], w: 156, o: vis},
      );
    }
    // isolated, the shells are gone and the chain behind the cylinder shows
    if (solo) {
      callouts.push(
        {name: 'Pistão · 3 anéis', sub: 'VEDAM A COMPRESSÃO', at: P(-28, s + E.comp - 6, 0), label: [330, 250], w: 128, o: vis},
        {name: 'Câmara de combustão', sub: `TAXA ${String(E.cr).replace('.', ',')} : 1`, at: P(16, E.deck - 6, 0), label: [990, 200], w: 150, o: vis},
        {name: 'Corrente de comando', sub: 'RELAÇÃO 2 : 1', at: P(26, 110, CHAIN_Z), label: [1000, 420], w: 130, o: vis},
      );
    }
    // exploded: each layer named once the engine has come apart
    if (ex > 0.01) {
      const L = layers(ex);
      const va = callOn * smoother((ex - 0.7) / 0.3);
      callouts.push(
        {name: 'Comando e balancins', sub: 'SAEM PRIMEIRO', at: P(-48, ROCK_Y + L.top, 18), label: [318, 128], w: 146, o: va},
        {name: 'Cabeçote', sub: 'VÁLVULAS, MOLAS E VELA', at: P(-54, E.deck + 20 + L.head, -20), label: [318, 268], w: 150, o: va},
        {name: 'Cilindro aletado', sub: 'ARREFECIDO A AR', at: P(50, E.deck - 40 + L.cyl, -20), label: [1000, 330], w: 128, o: va},
        {name: 'Pistão e biela', sub: 'NO VIRABREQUIM', at: P(28, s + 6, 0), label: [1000, 500], w: 120, o: va},
        {name: 'Carcaça', sub: 'BIPARTIDA', at: P(-70, -10, -70 - L.case), label: [318, 640], w: 100, o: va},
      );
    }
    // leaders from the panels into the engine: the rev counter to the crank, the pressure panel to the chamber
    const lead = callOn * (1 - smoother(ex / 0.15));
    callouts.push({name: '', sub: '', at: P(0, 0, 44), label: [282, 152], w: 0, o: lead});
    callouts.push({name: '', sub: '', at: P(0, E.deck - 14, 0), label: [1318 - 0.01, 501], w: 0, o: 0.9 * lead * (live && !live.overlays.charts ? 0 : 1)});
    ui.update({
      rpm,
      rpmK: rpm / RPM_MAX,
      playText: live ? live.playText : '1 / 40 VELOC.',
      playK: live ? live.playK : 0.33,
      paused: live ? live.paused : false,
      psi: psi(th),
      cam,
      cut: live ? live.cut : cutAt(t),
      overlays: live ? live.overlays : {callouts: 1, charge: 1, arrows: 1, isolate: solo ? 1 : 0, charts: 1, explode: ex > 0.5 ? 1 : 0},
      callouts,
      cursor,
    });
  };
}

// capture --config with {"quality": "draft"}: no AO, 2x MSAA, a 2048 shadow map; several times faster on a
// software renderer, for previews where no GPU is at hand
export function makeFilm() {
  return async ({cfg, canvas, capture}) => {
    const st = createStage({canvas});
    const resize = () => st.resize(1600, 900, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
    if (cfg?.quality === 'draft') st.setQuality({samples: 2, ao: false, shadow: 2048});
    resize();
    const ui = createConsole(document.getElementById('app'));
    const cursorAt = makeCursor(ui);
    const frame = makeConsoleFrame(ui, st);
    window.CG = st;
    return {
      resize,
      render(t) {
        const th = thetaAt(t);
        const cam = camName(t);
        const c = camAt(t);
        const ex = explodeAt(t);
        st.setCut(cutAt(t));
        st.frame(th, {...c, az: c.az * D2R, el: c.el * D2R}, {solo: soloAt(t), explode: ex});
        frame(t, {th, cam, rpm: rpmAt(t), cursor: cursorAt(t), since: t - viewStart(t), ex});
        return {};
      },
    };
  };
}
