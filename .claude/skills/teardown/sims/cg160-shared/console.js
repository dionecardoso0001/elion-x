// The CG 160 explorer's overlay, in Portuguese: title and rev counter top left, the slider-crank and the spec sheet
// on the left, the transport bottom left, the charge legend top centre, the cycle state, valve timing and p-V diagram
// on the right, camera / cut / layer toggles bottom right, the four-stroke strip bottom centre, and callouts with thin
// leaders into the engine. Fixed 1600 x 900 CSS layout; update(s) redraws every live part from the frame's state.
import {E, liftEx, liftIn, pistonFrac, pressure, SPEC, STROKES, strokeIndex, volume} from './kin.js';

export const C = {ink: '#16181b', mute: '#8b8f95', faint: '#c9ccd0', line: '#e1e3e6', panel: 'rgba(248,248,249,.94)', red: '#d6182b', blue: '#3d8fe0', grey: '#5d6670', orange: '#f05a23', exh: '#8b8f95'};
export const CAMS = ['hero', 'front', 'side', 'head', 'cyl'];
export const CUTS = ['glass', 'section', 'solid'];
export const OVERLAYS = ['callouts', 'charge', 'arrows', 'isolate', 'charts', 'explode'];
export const LABEL = {
  hero: 'HERÓI', front: 'FRENTE', side: 'LADO', head: 'CABEÇOTE', cyl: 'CILINDRO',
  glass: 'VIDRO', section: 'SEÇÃO', solid: 'SÓLIDO',
  callouts: 'LEGENDAS', charge: 'CARGA', arrows: 'SETAS', isolate: 'ISOLAR', charts: 'GRÁFICOS', explode: 'DESMONTAR',
};
export const RPM_MAX = 9000;
const nf = (v, d = 1) => v.toFixed(d).replace('.', ',');
// the four strokes in teaching order: [phase index in kin.js, colour]
const TEACH = [[2, C.blue], [3, C.grey], [0, C.orange], [1, C.exh]];
const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.pn{position:absolute;background:${C.panel};border:1px solid ${C.line};box-shadow:0 1px 2px rgba(20,22,26,.04)}
.cp{font-size:9.6px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;white-space:nowrap}
.mu{color:${C.mute}}
.tb{position:absolute;height:19px;padding:0 7px;display:flex;align-items:center;justify-content:center;font-size:8.8px;font-weight:600;letter-spacing:.9px;text-transform:uppercase;border:1px solid ${C.line};background:#fff;color:${C.ink};white-space:nowrap}
.call{position:absolute;white-space:nowrap}
.call b{display:block;font-size:11.5px;font-weight:600;letter-spacing:.1px}
.call span{display:block;font-size:8.6px;font-weight:500;letter-spacing:1.4px;color:${C.mute};text-transform:uppercase;margin-top:2px}
.cur{position:absolute;left:0;top:0;z-index:50;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
.ring{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:1.5px solid ${C.red};opacity:0;z-index:49}
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};

export function createConsole(app) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const ui = el(`<div class="ui"></div>`);
  app.appendChild(ui);
  const add = (h) => {
    const n = el(h);
    ui.appendChild(n);
    return n;
  };

  // ------------------------------------------------------------ title and rev counter
  add(`<div style="position:absolute;left:35px;top:33px;width:43px;height:3px;background:${C.red}"></div>`);
  add(`<div style="position:absolute;left:35px;top:47px;font-size:24px;font-weight:700;letter-spacing:-.2px">Honda CG 160 <span style="color:${C.red}">·</span> Motor 4 Tempos</div>`);
  add(`<div class="cp" style="position:absolute;left:35px;top:81px;font-weight:500;letter-spacing:1.7px;font-size:9.4px">MONOCILÍNDRICO &nbsp;•&nbsp; OHC 2 VÁLVULAS &nbsp;•&nbsp; ARREFECIDO A AR &nbsp;•&nbsp; ${nf(SPEC.cc)} CM³</div>`);
  const rpmBig = add(`<div style="position:absolute;left:33px;top:103px;font-size:56px;font-weight:800;letter-spacing:-3.2px;color:${C.red};line-height:1"></div>`);
  add(`<div style="position:absolute;left:255px;top:141px;font-size:11px;font-weight:500">${RPM_MAX}</div>`);
  add(`<div style="position:absolute;left:35px;top:166px;width:247px;height:6px;border:1px solid ${C.faint};border-top:none"></div>`);
  add(`<div style="position:absolute;left:35px;top:174px;width:247px;height:9px;background:#e6e7e9"></div>`);
  const rpmFill = add(`<div style="position:absolute;left:35px;top:174px;height:9px;background:${C.red}"></div>`);
  add(`<div class="cp mu" style="position:absolute;left:35px;top:188px;font-size:9px;font-weight:500">0</div>`);
  add(`<div class="cp" style="position:absolute;left:212px;top:188px;font-size:9px;font-weight:500;color:${C.ink}">ROT / MIN</div>`);
  add(`<div style="position:absolute;left:35px;top:206px;width:247px;height:1px;background:${C.faint}"></div>`);
  add(`<div style="position:absolute;left:35px;top:213px;font-size:12.5px;font-weight:500">Virabrequim</div>`);

  // ------------------------------------------------------------ slider-crank
  add(`<div class="pn" style="left:35px;top:274px;width:247px;height:208px"></div>`);
  add(`<div class="cp" style="position:absolute;left:46px;top:286px;font-weight:700">BIELA-MANIVELA</div>`);
  const scAng = add(`<div class="cp mu" style="position:absolute;right:${1600 - 271}px;top:286px;font-weight:500"></div>`);
  const sc = add(`<svg style="position:absolute;left:46px;top:303px" width="226" height="130"></svg>`);
  add(`<div style="position:absolute;left:46px;top:440px;width:226px;height:1px;background:${C.line}"></div>`);
  add(`<div style="position:absolute;left:46px;top:447px;font-size:9.5px;color:${C.mute};font-family:'JetBrains Mono',monospace">s = r·cos φ + √(L² − r² sin²φ)</div>`);
  add(`<div style="position:absolute;left:46px;top:461px;font-size:9.5px;color:${C.mute}">r <b style="color:${C.ink}">${nf(E.r / 10, 2)}</b> cm &nbsp;·&nbsp; L <b style="color:${C.ink}">${nf(E.rod / 10)}</b> cm &nbsp;<span style="font-size:8.4px;letter-spacing:1px">(L ESTIMADO)</span></div>`);

  // ------------------------------------------------------------ the spec sheet, with the displacement checked by hand
  add(`<div class="pn" style="left:35px;top:490px;width:247px;height:192px"></div>`);
  add(`<div class="cp" style="position:absolute;left:46px;top:502px;font-weight:700">FICHA TÉCNICA</div>`);
  add(`<div class="cp mu" style="position:absolute;right:${1600 - 271}px;top:502px;font-weight:500">GASOLINA</div>`);
  [
    ['DIÂMETRO × CURSO', `${nf(SPEC.bore)} × ${nf(SPEC.stroke)} mm`],
    ['CILINDRADA', `${nf(SPEC.cc)} cm³`],
    ['TAXA DE COMPRESSÃO', `${nf(SPEC.cr)} : 1`],
    ['POTÊNCIA', `${nf(SPEC.cv)} cv · 8.000 rpm`],
    ['TORQUE', `${nf(SPEC.kgfm, 2)} kgf·m · 6.750 rpm`],
    ['ALIMENTAÇÃO', 'INJEÇÃO PGM-FI'],
  ].forEach(([k, v], i) => {
    add(`<div class="cp mu" style="position:absolute;left:46px;top:${526 + i * 20}px;font-weight:500;font-size:8.4px;letter-spacing:1.2px">${k}</div>`);
    add(`<div style="position:absolute;right:${1600 - 271}px;top:${523 + i * 20}px;font-size:11px;font-weight:600">${v}</div>`);
  });
  add(`<div style="position:absolute;left:46px;top:648px;width:226px;height:1px;background:${C.line}"></div>`);
  const cc = (Math.PI / 4) * (SPEC.bore / 10) ** 2 * (SPEC.stroke / 10);
  add(`<div style="position:absolute;left:46px;top:656px;font-size:9.5px;color:${C.mute};font-family:'JetBrains Mono',monospace">π/4 · ${nf(SPEC.bore / 10, 2)}² · ${nf(SPEC.stroke / 10, 2)} ≈ <b style="color:${C.ink}">${nf(cc)}</b> cm³</div>`);

  // ------------------------------------------------------------ transport
  add(`<div class="pn" style="left:35px;top:774px;width:259px;height:111px"></div>`);
  const btn = {};
  btn.pause = add(`<div class="tb" style="left:45px;top:782px;width:99px;height:26px;background:${C.red};color:#fff;border-color:${C.red};font-size:9.6px">❚❚ &nbsp;PAUSAR</div>`);
  btn.back = add(`<div class="tb" style="left:149px;top:782px;width:66px;height:26px;font-size:9.6px">−15°</div>`);
  btn.fwd = add(`<div class="tb" style="left:219px;top:782px;width:66px;height:26px;font-size:9.6px">+15°</div>`);
  add(`<div class="cp" style="position:absolute;left:45px;top:818px;font-weight:500">ROTAÇÃO</div>`);
  const speedVal = add(`<div class="cp" style="position:absolute;right:${1600 - 284}px;top:818px;font-weight:700"></div>`);
  const SL = {x: 46, w: 238};
  add(`<div style="position:absolute;left:${SL.x}px;top:836px;width:${SL.w}px;height:2px;background:#e1e3e6"></div>`);
  const speedKnob = add(`<div style="position:absolute;top:831px;width:9px;height:11px;margin-left:-4.5px;background:${C.red}"></div>`);
  add(`<div class="cp" style="position:absolute;left:45px;top:851px;font-weight:500">REPRODUÇÃO</div>`);
  const playVal = add(`<div class="cp" style="position:absolute;right:${1600 - 284}px;top:851px;font-weight:700"></div>`);
  add(`<div style="position:absolute;left:${SL.x}px;top:869px;width:${SL.w}px;height:2px;background:#e1e3e6"></div>`);
  const playKnob = add(`<div style="position:absolute;top:864px;width:9px;height:11px;margin-left:-4.5px;background:${C.red}"></div>`);

  // ------------------------------------------------------------ legend
  add(`<div class="cp" style="position:absolute;left:0;right:0;top:36px;display:flex;justify-content:center;gap:16px;font-weight:500;font-size:9.6px">
    ${[['AR + COMBUSTÍVEL', C.blue], ['COMPRIMIDO', C.grey], ['COMBUSTÃO', C.orange], ['ESCAPE', C.exh]].map(([n, c]) => `<span><i style="display:inline-block;width:15px;height:2.4px;background:${c};vertical-align:middle;margin-right:6px"></i>${n}</span>`).join('')}</div>`);

  // ------------------------------------------------------------ cycle state
  add(`<div class="pn" style="left:1318px;top:36px;width:245px;height:209px"></div>`);
  add(`<div class="cp" style="position:absolute;left:1329px;top:47px;font-weight:500">CICLO <b>4 TEMPOS</b></div>`);
  const cycAng = add(`<div class="cp mu" style="position:absolute;right:${1600 - 1552}px;top:47px;font-weight:500"></div>`);
  const strokeBig = add(`<div style="position:absolute;left:1329px;top:61px;font-size:24px;font-weight:700"></div>`);
  const strokeList = add(`<div style="position:absolute;left:1329px;top:97px"></div>`);
  add(`<div style="position:absolute;left:1329px;top:165px;width:224px;height:1px;background:${C.line}"></div>`);
  const barBig = add(`<div style="position:absolute;left:1328px;top:173px;font-size:36px;font-weight:800;letter-spacing:-1.6px;color:${C.red};line-height:1"></div>`);
  const barUnit = add(`<div style="position:absolute;top:197px;font-size:10.5px;font-weight:500;letter-spacing:1px;line-height:1.35">BAR<br><span style="color:${C.mute};letter-spacing:1.5px">PRESSÃO NA CÂMARA</span></div>`);
  add(`<div style="position:absolute;left:1329px;top:228px;width:224px;height:5px;background:#e6e7e9"></div>`);
  const barFill = add(`<div style="position:absolute;left:1329px;top:228px;height:5px;background:${C.red}"></div>`);

  // ------------------------------------------------------------ valve timing
  add(`<div class="pn" data-g="charts" style="left:1318px;top:252px;width:245px;height:184px"></div>`);
  add(`<div class="cp" data-g="charts" style="position:absolute;left:1329px;top:263px;font-weight:700">COMANDO DE VÁLVULAS</div>`);
  add(`<div class="cp mu" data-g="charts" style="position:absolute;right:${1600 - 1552}px;top:263px;font-weight:500;font-size:8.4px;letter-spacing:1px">ILUSTRATIVO</div>`);
  const vtLeg = add(`<div class="cp" data-g="charts" style="position:absolute;left:1329px;top:280px;font-weight:500;font-size:9px"></div>`);
  const vt = add(`<svg data-g="charts" style="position:absolute;left:1326px;top:296px" width="232" height="135"></svg>`);

  // ------------------------------------------------------------ indicator diagram
  add(`<div class="pn" data-g="charts" style="left:1318px;top:443px;width:245px;height:150px"></div>`);
  add(`<div class="cp" data-g="charts" style="position:absolute;left:1329px;top:455px;font-weight:700">DIAGRAMA p-V</div>`);
  add(`<div class="cp mu" data-g="charts" style="position:absolute;right:${1600 - 1552}px;top:455px;font-weight:500">MODELO</div>`);
  const id = add(`<svg data-g="charts" style="position:absolute;left:1326px;top:470px" width="232" height="120"></svg>`);

  // ------------------------------------------------------------ camera, cut, layers
  add(`<div class="pn" style="left:1296px;top:690px;width:268px;height:195px"></div>`);
  const group = (title, keys, y) => {
    add(`<div class="cp mu" style="position:absolute;left:1305px;top:${y}px;font-weight:500">${title}</div>`);
    let x = 1305;
    let yy = y + 15;
    keys.forEach((k) => {
      const w = Math.round(LABEL[k].length * 6.2 + 14);
      if (x + w > 1556) {
        x = 1305;
        yy += 23;
      }
      btn[k] = add(`<div class="tb" style="left:${x}px;top:${yy}px;width:${w}px">${LABEL[k]}</div>`);
      x += w + 4;
    });
  };
  group('CÂMERA', CAMS, 697);
  group('CORTE', CUTS, 762);
  group('CAMADAS', OVERLAYS, 806);

  // ------------------------------------------------------------ the four strokes
  add(`<div class="cp mu" style="position:absolute;left:0;right:0;top:795px;text-align:center;font-weight:500"><span style="color:${C.ink}">CICLO DE 4 TEMPOS</span> &nbsp;— &nbsp;720° DE VIRABREQUIM</div>`);
  const strip = add(`<svg style="position:absolute;left:590px;top:815px" width="420" height="34"></svg>`);
  add(`<div class="cp mu" style="position:absolute;left:0;right:0;top:852px;text-align:center;font-weight:500">UMA COMBUSTÃO A CADA DUAS VOLTAS DO VIRABREQUIM</div>`);
  add(`<div class="cp" style="position:absolute;left:0;right:0;top:874px;text-align:center;font-weight:500;color:${C.faint}">ARRASTE PARA GIRAR &nbsp;·&nbsp; ROLE PARA ZOOM &nbsp;·&nbsp; H OCULTA O PAINEL &nbsp;·&nbsp; D DESMONTA &nbsp;·&nbsp; MODELO EDUCACIONAL, SEM AFILIAÇÃO COM A HONDA</div>`);

  // ------------------------------------------------------------ callouts, the pointer
  const callSvg = add(`<svg data-callouts style="position:absolute;inset:0;overflow:visible" width="1600" height="900"></svg>`);
  const callG = add(`<div data-callouts style="position:absolute;inset:0"></div>`);
  const ring = add(`<div class="ring"></div>`);
  const cur = add(`<div class="cur"><svg width="22" height="22" viewBox="0 0 34 34"><path d="M4 3 L30 13.5 L17.5 17.5 L13.5 30 Z" fill="#111" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg></div>`);
  const centre = (n) => {
    const r = n.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const spots = Object.fromEntries(Object.entries(btn).map(([k, n]) => [k, centre(n)]));
  const knobX = (v) => SL.x + v * SL.w;

  const pointer = (c) => {
    cur.style.display = c.x < 0 ? 'none' : 'block';
    cur.style.transform = `translate(${(c.x - 3).toFixed(2)}px, ${(c.y - 2).toFixed(2)}px) scale(${c.press ? 0.88 : 1})`;
    ring.style.left = `${c.ringX}px`;
    ring.style.top = `${c.ringY}px`;
    ring.style.opacity = String(c.ring * 0.85);
    ring.style.transform = `scale(${(0.35 + 0.9 * (1 - c.ring)).toFixed(3)})`;
  };

  return {
    spots,
    speedKnob: (v) => [knobX(v), 836],
    playKnob: (v) => [knobX(v), 869],
    btn,
    root: ui,
    update(s) {
      rpmBig.textContent = Math.round(s.rpm);
      rpmFill.style.width = `${((Math.min(s.rpm, RPM_MAX) / RPM_MAX) * 247).toFixed(1)}px`;
      speedVal.textContent = `${Math.round(s.rpm)} RPM`;
      speedKnob.style.left = `${knobX(s.rpmK).toFixed(1)}px`;
      playVal.textContent = s.playText;
      playKnob.style.left = `${knobX(s.playK).toFixed(1)}px`;
      btn.pause.innerHTML = s.paused ? '▶ &nbsp;CONTINUAR' : '❚❚ &nbsp;PAUSAR';

      // slider-crank
      const ph = ((s.psi % 720) + 720) % 720;
      const ca = ph % 360;
      scAng.innerHTML = `<b style="color:${C.ink}">${Math.round(ca)}°</b> APÓS O PMS`;
      {
        const cx = 40;
        const cy = 62;
        const r = 18;
        const Lr = 61;
        const a = (ca * Math.PI) / 180;
        const px = cx + r * Math.cos(a);
        const py = cy - r * Math.sin(a);
        const sx = cx + r * Math.cos(a) + Math.sqrt(Lr * Lr - (r * Math.sin(a)) ** 2);
        sc.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${r + 18}" fill="none" stroke="${C.line}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.faint}" stroke-dasharray="2 2"/>
          <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${C.red}" stroke-width="2"/>
          <line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${cy}" stroke="${C.ink}" stroke-width="1.2"/>
          <rect x="${(sx - 10).toFixed(1)}" y="${cy - 30}" width="20" height="60" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/>
          <line x1="${cx + Lr - r + 10}" x2="226" y1="${cy - 32}" y2="${cy - 32}" stroke="${C.ink}" stroke-width="1"/><line x1="${cx + Lr - r + 10}" x2="226" y1="${cy + 32}" y2="${cy + 32}" stroke="${C.ink}" stroke-width="1"/>
          <circle cx="${cx}" cy="${cy}" r="3.5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="#fff" stroke="${C.ink}" stroke-width="1.6"/><circle cx="${sx.toFixed(1)}" cy="${cy}" r="3" fill="#fff" stroke="${C.ink}" stroke-width="1.4"/>
          <text x="${(cx + px) / 2 + 4}" y="${(cy + py) / 2 - 3}" font-size="9" fill="${C.ink}">r</text><text x="${(px + sx) / 2}" y="${cy - 6}" font-size="9" fill="${C.ink}">L</text>
          <line x1="${cx + Lr - r}" x2="${cx + Lr + r}" y1="112" y2="112" stroke="${C.ink}" stroke-width=".8"/><line x1="${cx + Lr - r}" x2="${cx + Lr - r}" y1="106" y2="116" stroke="${C.ink}" stroke-width=".8"/><line x1="${cx + Lr + r}" x2="${cx + Lr + r}" y1="106" y2="116" stroke="${C.ink}" stroke-width=".8"/>
          <text x="${cx + Lr + r + 6}" y="126" font-size="9.4" letter-spacing="1.4" fill="${C.mute}">CURSO ${nf(SPEC.stroke)} MM</text>`;
      }

      // cycle state
      const k = strokeIndex(ph);
      const stroke = STROKES[k];
      cycAng.innerHTML = `<b style="color:${C.ink}">${Math.round(ph)}°</b> DE 720°`;
      strokeBig.textContent = stroke.charAt(0) + stroke.slice(1).toLowerCase();
      strokeBig.style.color = k === 0 ? C.red : C.ink;
      strokeList.innerHTML = TEACH.map(([i], n) => `<div class="cp" style="height:16.5px;display:flex;align-items:center;gap:10px;font-weight:500;color:${i === k ? C.ink : C.mute}"><i style="display:block;width:31px;height:2px;background:${i === k ? C.red : C.line}"></i>${n + 1}º ${STROKES[i]}</div>`).join('');
      const bar = pressure(ph);
      barBig.textContent = bar < 10 ? nf(bar) : Math.round(bar);
      barUnit.style.left = `${1334 + barBig.getBoundingClientRect().width + 8}px`;
      barFill.style.width = `${Math.min(224, (bar / 55) * 224).toFixed(1)}px`;

      // valve timing over 720°, the cursor at the current phase
      {
        const W = 232;
        const X = (d) => 16 + (d / 720) * (W - 24);
        const Y = (v) => 108 - v * 92;
        let h = `<text x="2" y="14" font-size="6.5" fill="${C.mute}">%</text>`;
        for (const [v, l] of [[0, '0'], [0.5, '50'], [1, '100']]) h += `<text x="12" y="${Y(v) + 2}" font-size="6.5" text-anchor="end" fill="${C.mute}">${l}</text>`;
        ['COMB', 'ESC', 'ADM', 'COMP'].forEach((n, i) => (h += `<text x="${X(i * 180 + 90)}" y="10" font-size="6.2" letter-spacing=".8" text-anchor="middle" fill="${C.mute}">${n}</text>`));
        h += `<rect x="${X(k * 180)}" y="${Y(1)}" width="${X(180) - X(0)}" height="92" fill="${k === 0 ? 'rgba(214,24,43,.1)' : 'rgba(20,22,26,.05)'}"/>`;
        for (const d of [180, 360, 540]) h += `<line x1="${X(d)}" x2="${X(d)}" y1="${Y(1)}" y2="${Y(0)}" stroke="${C.line}" stroke-width=".8"/>`;
        h += `<line x1="${X(0)}" x2="${X(720)}" y1="${Y(0)}" y2="${Y(0)}" stroke="${C.ink}" stroke-width=".8"/>`;
        const curve = (fn, col, w) => {
          let p = '';
          for (let d = 0; d <= 720; d += 4) p += `${d ? 'L' : 'M'}${X(d).toFixed(1)} ${Y(fn(d)).toFixed(1)}`;
          return `<path d="${p}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
        };
        h += curve((d) => 1 - pistonFrac(d), C.grey, 1.3) + curve(liftEx, C.orange, 1.5) + curve(liftIn, C.blue, 1.5);
        h += `<line x1="${X(ph)}" x2="${X(ph)}" y1="${Y(1) - 4}" y2="${Y(0)}" stroke="${C.red}" stroke-width="1.4"/>`;
        for (const d of [0, 180, 360, 540, 720]) h += `<text x="${X(d)}" y="${Y(0) + 10}" font-size="6.5" text-anchor="middle" fill="${C.mute}">${d}</text>`;
        h += `<text x="${X(720)}" y="${Y(0) + 20}" font-size="6.2" letter-spacing="1" text-anchor="end" fill="${C.mute}">GRAUS APÓS A IGNIÇÃO</text>`;
        vt.innerHTML = h;
        vtLeg.innerHTML = `<span style="color:${C.grey}">—</span> PISTÃO <b>${Math.round((1 - pistonFrac(ph)) * 100)}</b> % &nbsp; <span style="color:${C.blue}">—</span> ADM <b>${nf(liftIn(ph), 2)}</b> &nbsp; <span style="color:${C.orange}">—</span> ESC <b>${nf(liftEx(ph), 2)}</b>`;
      }
      // indicator diagram: pressure against volume over the cycle, the dot at the current phase
      {
        const W = 232;
        const X = (v) => 18 + ((v - 1) / (E.cr - 1)) * (W - 30);
        const Y = (p) => 98 - Math.min(1, p / 55) * 82;
        let loop = '';
        for (let d = 0; d <= 720; d += 3) loop += `${d ? 'L' : 'M'}${X(volume(d)).toFixed(1)} ${Y(pressure(d)).toFixed(1)}`;
        let h = `<text x="2" y="12" font-size="6.5" fill="${C.mute}">bar</text><text x="12" y="${Y(50) + 2}" font-size="6.5" text-anchor="end" fill="${C.mute}">50</text><text x="12" y="${Y(25) + 2}" font-size="6.5" text-anchor="end" fill="${C.mute}">25</text><text x="12" y="${Y(0) + 2}" font-size="6.5" text-anchor="end" fill="${C.mute}">0</text>`;
        h += `<line x1="${X(1)}" x2="${X(E.cr)}" y1="${Y(0)}" y2="${Y(0)}" stroke="${C.ink}" stroke-width=".8"/><line x1="${X(1)}" x2="${X(1)}" y1="${Y(55)}" y2="${Y(0)}" stroke="${C.ink}" stroke-width=".8"/>`;
        h += `<path d="${loop} Z" fill="rgba(214,24,43,.12)" stroke="${C.ink}" stroke-width="1.3"/>`;
        h += `<text x="${X(1.3)}" y="${Y(52)}" font-size="6.2" letter-spacing=".8" fill="${C.mute}">IGNIÇÃO</text><text x="${X(4.2)}" y="${Y(14)}" font-size="6.2" letter-spacing=".8" fill="${C.mute}">EXPANSÃO</text><text x="${X(5.6)}" y="${Y(3.5)}" font-size="6.2" letter-spacing=".8" fill="${C.mute}">COMPRESSÃO</text>`;
        h += `<circle cx="${X(volume(ph)).toFixed(1)}" cy="${Y(pressure(ph)).toFixed(1)}" r="3" fill="${C.red}"/>`;
        h += `<text x="${X(1)}" y="${Y(0) + 10}" font-size="6.2" fill="${C.mute}">PMS</text><text x="${X(E.cr)}" y="${Y(0) + 10}" font-size="6.2" text-anchor="end" fill="${C.mute}">PMI</text><text x="${X(E.cr)}" y="${Y(0) + 19}" font-size="6" letter-spacing=".8" text-anchor="end" fill="${C.mute}">VOLUME ×Vc · 1 → ${nf(E.cr)}</text>`;
        id.innerHTML = h;
      }

      // the four strokes in teaching order, the current one lit, a cursor through the 720°
      {
        let h = '';
        TEACH.forEach(([i, col], n) => {
          const on = i === k;
          const x = n * 105;
          h += `<rect x="${x + 1}" y="4" width="103" height="26" fill="${on ? col : '#fff'}" stroke="${on ? col : C.faint}"/>`;
          h += `<text x="${x + 52.5}" y="21" font-size="8.4" font-weight="600" letter-spacing="1.1" text-anchor="middle" fill="${on ? '#fff' : C.mute}">${n + 1}º ${STROKES[i]}</text>`;
        });
        const u = (((ph - 360) % 720) + 720) % 720 / 720;
        h += `<line x1="${(u * 420).toFixed(1)}" x2="${(u * 420).toFixed(1)}" y1="0" y2="34" stroke="${C.red}" stroke-width="2"/>`;
        strip.innerHTML = h;
      }

      // toggles
      const paint = (k2, on, col) => {
        btn[k2].style.background = on ? col : '#fff';
        btn[k2].style.color = on ? '#fff' : C.ink;
        btn[k2].style.borderColor = on ? col : C.line;
      };
      for (const k2 of CAMS) paint(k2, s.cam === k2, C.ink);
      for (const k2 of CUTS) paint(k2, s.cut === k2, C.ink);
      for (const k2 of OVERLAYS) paint(k2, !!s.overlays[k2], C.red);

      // callouts: a label, a thin leader to its point in the engine
      let lh = '';
      let ch = '';
      for (const c of s.callouts) {
        if (c.o < 0.02 || !c.at) continue;
        const [ax, ay] = c.at;
        const [lx, ly] = c.label;
        lh += `<polyline points="${ax.toFixed(1)},${ay.toFixed(1)} ${lx.toFixed(1)},${(ly + 16).toFixed(1)} ${(lx + c.w).toFixed(1)},${(ly + 16).toFixed(1)}" fill="none" stroke="${C.mute}" stroke-width=".8" opacity="${c.o.toFixed(2)}"/>`;
        ch += `<div class="call" style="left:${lx.toFixed(1)}px;top:${(ly - 10).toFixed(1)}px;opacity:${c.o.toFixed(2)}"><b>${c.name}</b><span>${c.sub}</span></div>`;
      }
      callSvg.innerHTML = lh;
      callG.innerHTML = ch;
      pointer(s.cursor);
    },
    pointer,
  };
}
