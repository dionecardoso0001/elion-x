// The Honda CG 160 engine, built from code in millimetres in the V8 example's study-model look. The crankcase, the
// finned cylinder and the head are modelled as their back halves, the classic exhibition cutaway; the SOLID cut adds
// the mirrored front halves back. Inside: a glass liner with the charge in it, a polished piston with three rings, a
// black rod, two full-circle flywheels, the camshaft under two rocker arms, two valves on coil springs, the cam chain
// on its 2:1 sprockets, the magneto rotor, the injection throttle body, the exhaust header and the spark plug.
// update(th, ops) poses everything for crank angle th (degrees). The model is drawn at 1.5:1, one world unit = 1 m.
import * as THREE from 'three';
import {chargeOf, E, liftEx, liftIn, piston, pressure, psi, VALVE} from './kin.js';

const V3 = THREE.Vector3;
const D2R = Math.PI / 180;
const DECK = E.deck;
export const SCALE = 0.0015;
const smoother = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * u * (u * (u * 6 - 15) + 10);
};

// ------------------------------------------------------------ layout (mm), also read by the film's callouts
const TILT = 12 * D2R; // both valves lean outboard
const SEAT_Y = DECK + 3; // the valve faces sit 3 mm up in the head's chamber
const STEM = 92;
export const VALVES = [
  {kind: 'in', x: -14, dir: -1, head: 13, z: -6},
  {kind: 'ex', x: 14, dir: 1, head: 11, z: 6},
];
export const TIP_Y = SEAT_Y + STEM * Math.cos(TILT);
export const ROCK_Y = TIP_Y + 6.5; // the rocker beam's centre: a 3 mm tip cap, half a 7 mm beam
const ARM = 18; // rocker half length: valve lift = cam lift
export const CAM_Y = ROCK_Y - 16; // 12 mm base circle under the rocker's inner end, 0.5 mm valve clearance
export const CHAIN_Z = -46;
export const CASE = {top: 72, z: 70};
const CAGE_TOP = ROCK_Y + 24;
const SPR_A = 12.5; // chain pitch radius on the crank sprocket
const SPR_B = 25.5; // and on the cam sprocket: twice the teeth, half the speed

/** explode 0..1 → how far each layer has gone (mm), the outermost first so nothing passes through anything */
export const layers = (ex) => {
  const lay = (a) => smoother((ex - a) / 0.45);
  return {top: 170 * lay(0), head: 120 * lay(0.12), cyl: 75 * lay(0.25), case: 70 * lay(0.38), mag: 110 * lay(0.45)};
};

// ------------------------------------------------------------ geometry helpers
function gearGeo(teeth, rOut, rRoot, width, holeR = 0) {
  const sh = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const da = (Math.PI * 2) / teeth;
    const pts = [
      [rRoot, a0],
      [rRoot, a0 + da * 0.2],
      [rOut, a0 + da * 0.33],
      [rOut, a0 + da * 0.62],
      [rRoot, a0 + da * 0.75],
    ];
    pts.forEach(([r, a], k) => (i === 0 && k === 0 ? sh.moveTo(r * Math.cos(a), r * Math.sin(a)) : sh.lineTo(r * Math.cos(a), r * Math.sin(a))));
  }
  sh.closePath();
  if (holeR) {
    const h = new THREE.Path();
    h.absarc(0, 0, holeR, 0, Math.PI * 2, true);
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, {depth: width, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.6, bevelSegments: 1, curveSegments: 4});
  g.translate(0, 0, -width / 2);
  g.computeVertexNormals();
  return g;
}
function helixGeo(r, wire, turns, len, seg = 160) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const a = u * turns * Math.PI * 2;
    pts.push(new V3(Math.cos(a) * r, u * len, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, wire, 6, false);
}
// a horizontal plate on the back half (z ≤ 0): hw half width along x, hd depth along -z, rounded back corners; holeR
// carves the half-round notch the bore passes through. Its underside sits at y = 0.
function halfPlate(hw, hd, thick, holeR = 0, rc = 9) {
  const sh = new THREE.Shape();
  sh.moveTo(-hw, 0);
  sh.lineTo(-hw, hd - rc);
  sh.quadraticCurveTo(-hw, hd, -hw + rc, hd);
  sh.lineTo(hw - rc, hd);
  sh.quadraticCurveTo(hw, hd, hw, hd - rc);
  sh.lineTo(hw, 0);
  if (holeR) {
    sh.lineTo(holeR, 0);
    sh.absarc(0, 0, holeR, 0, Math.PI, false);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {depth: thick, bevelEnabled: false, curveSegments: 28});
  g.rotateX(-Math.PI / 2); // the shape's +y becomes -z, the extrusion goes up
  return g;
}
// the crankcase half: a U-shaped wall round the flywheels, open on top where the cylinder sits, from z = 0 back
function caseWallGeo(t = 5) {
  const sh = new THREE.Shape();
  sh.moveTo(-62, CASE.top);
  sh.lineTo(-80, 0);
  sh.absarc(0, 0, 80, Math.PI, Math.PI * 2, false);
  sh.lineTo(62, CASE.top);
  sh.lineTo(62 - t, CASE.top);
  sh.lineTo(80 - t, 0);
  sh.absarc(0, 0, 80 - t, 0, Math.PI, true);
  sh.lineTo(-62 + t, CASE.top);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {depth: CASE.z, bevelEnabled: false, curveSegments: 40});
  g.translate(0, 0, -CASE.z);
  return g;
}
// and its side cover, with the main bearing's bore
function caseCoverGeo(thick = 5) {
  const sh = new THREE.Shape();
  sh.moveTo(-62, CASE.top);
  sh.lineTo(-80, 0);
  sh.absarc(0, 0, 80, Math.PI, Math.PI * 2, false);
  sh.lineTo(62, CASE.top);
  sh.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, 16, 0, Math.PI * 2, true);
  sh.holes.push(h);
  const g = new THREE.ExtrudeGeometry(sh, {depth: thick, bevelEnabled: false, curveSegments: 40});
  g.translate(0, 0, -CASE.z - thick);
  return g;
}
// a full-circle flywheel: two lightening holes on the pin side, so the far side is the counterweight
function flywheelGeo(R, thick) {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, R, 0, Math.PI * 2, false);
  for (const a of [-50, 50]) {
    const ar = (90 + a) * D2R;
    const h = new THREE.Path();
    h.absarc(34 * Math.cos(ar), 34 * Math.sin(ar), 8, 0, Math.PI * 2, true);
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, {depth: thick, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2, curveSegments: 48});
  g.translate(0, 0, -thick / 2);
  return g;
}
// the chain's loop round both sprockets: two arcs and the two external tangents; at(s) gives point and heading
const CHAIN = (() => {
  const a = SPR_A;
  const b = SPR_B;
  const D = CAM_Y;
  const beta = Math.asin((b - a) / D);
  const cb = Math.cos(beta);
  const sb = Math.sin(beta);
  const Ls = D * cb;
  const segs = [Ls, b * (Math.PI + 2 * beta), Ls, a * (Math.PI - 2 * beta)];
  const P = segs.reduce((x, y) => x + y, 0);
  const line = (x0, y0, x1, y1, k) => ({x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, ang: Math.atan2(y1 - y0, x1 - x0)});
  const at = (s) => {
    s = ((s % P) + P) % P;
    if (s < segs[0]) return line(a * cb, -a * sb, b * cb, D - b * sb, s / segs[0]);
    s -= segs[0];
    if (s < segs[1]) {
      const t = -beta + s / b;
      return {x: b * Math.cos(t), y: D + b * Math.sin(t), ang: t + Math.PI / 2};
    }
    s -= segs[1];
    if (s < segs[2]) return line(-b * cb, D - b * sb, -a * cb, -a * sb, s / segs[2]);
    s -= segs[2];
    const t = Math.PI + beta + s / a;
    return {x: a * Math.cos(t), y: a * Math.sin(t), ang: t + Math.PI / 2};
  };
  return {P, at};
})();

export function buildEngine() {
  const root = new THREE.Group();
  const M = {
    black: new THREE.MeshPhysicalMaterial({color: '#141518', roughness: 0.3, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.18}),
    blackMatte: new THREE.MeshPhysicalMaterial({color: '#1b1c1f', roughness: 0.55, metalness: 0.15, clearcoat: 0.25}),
    fin: new THREE.MeshPhysicalMaterial({color: '#202227', roughness: 0.48, metalness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.3}),
    steel: new THREE.MeshStandardMaterial({color: '#cfd2d6', roughness: 0.22, metalness: 1}),
    chain: new THREE.MeshStandardMaterial({color: '#8e9298', roughness: 0.38, metalness: 0.9}),
    alu: new THREE.MeshStandardMaterial({color: '#d9dbdf', roughness: 0.3, metalness: 0.85}),
    ceramic: new THREE.MeshPhysicalMaterial({color: '#f3f0ea', roughness: 0.35, metalness: 0, clearcoat: 0.6}),
    glass: new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6}),
    red: new THREE.MeshBasicMaterial({color: '#e3172c', transparent: true, opacity: 0.9, depthWrite: false}),
  };
  const add = (parent, geo, mat, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  // the shells: everything ISOLATE fades, so the mechanism is left alone
  const shells = [];
  const shell = (parent, geo, mat) => {
    const m = add(parent, geo, mat);
    shells.push(m);
    return m;
  };
  // the mirrored front half of a shell group, shown only in the SOLID cut
  const frontShells = [];
  const mirror = (back) => {
    const f = back.clone();
    f.scale.z = -1;
    back.parent.add(f);
    f.traverse((m) => m.isMesh && shells.push(m));
    frontShells.push(f);
    return f;
  };

  // ------------------------------------------------------------ crankcase
  const caseBack = new THREE.Group();
  root.add(caseBack);
  shell(caseBack, caseWallGeo(), M.blackMatte);
  shell(caseBack, caseCoverGeo(), M.blackMatte);
  const caseFront = mirror(caseBack);

  // ------------------------------------------------------------ cylinder: glass liner, cooling fins, base flange, gasket
  const cylG = new THREE.Group();
  root.add(cylG);
  const liner = add(cylG, new THREE.CylinderGeometry(E.bore / 2 + 2.5, E.bore / 2 + 2.5, 96, 48, 1, true), M.glass, false);
  liner.position.y = DECK - 48;
  liner.renderOrder = 3;
  const cylBack = new THREE.Group();
  cylG.add(cylBack);
  const bore = E.bore / 2 + 3.2;
  for (let k = 0; k < 8; k++) shell(cylBack, halfPlate(50, 40, 2.4, bore), M.fin).position.y = DECK - 12 - k * 10.6;
  shell(cylBack, halfPlate(52, 42, 5, bore), M.black).position.y = CASE.top;
  shell(cylBack, halfPlate(54, 42, 2.2, E.bore / 2 + 1), M.black).position.y = DECK - 2.2;
  mirror(cylBack);
  // the charge: a column of gas between the crown and the head
  const charge = new THREE.Mesh(new THREE.CylinderGeometry(E.bore / 2 - 1, E.bore / 2 - 1, 1, 40), new THREE.MeshBasicMaterial({color: '#4a90e2', transparent: true, opacity: 0.35, depthWrite: false}));
  charge.renderOrder = 2;
  cylG.add(charge);

  // ------------------------------------------------------------ head: core and fins, valves and springs, plug, ports
  const head = new THREE.Group();
  root.add(head);
  const headBack = new THREE.Group();
  head.add(headBack);
  const core = new THREE.BoxGeometry(88, 40, 36);
  core.translate(0, DECK + 20, -18);
  shell(headBack, core, M.black);
  for (let k = 0; k < 4; k++) shell(headBack, halfPlate(54, 42, 2.4), M.fin).position.y = DECK + 6 + k * 10.5;
  mirror(headBack);

  const top = new THREE.Group();
  root.add(top);
  const valves = VALVES.map((v) => {
    const vg = new THREE.Group();
    head.add(vg);
    vg.rotation.z = -v.dir * TILT;
    add(vg, new THREE.CylinderGeometry(5, v.head, 5, 32), M.steel).position.y = 2.5;
    add(vg, new THREE.CylinderGeometry(2.8, 2.8, STEM, 12), M.steel).position.y = STEM / 2;
    add(vg, new THREE.CylinderGeometry(9.5, 8, 3, 24), M.black).position.y = STEM - 10;
    add(vg, new THREE.CylinderGeometry(4, 4, 3, 12), M.steel).position.y = STEM + 1.5;
    // the spring: from its seat on the head up to the retainer, squeezed by the lift
    const base = 48;
    const len = STEM - 10 - base;
    const spring = new THREE.Group();
    head.add(spring);
    spring.rotation.z = -v.dir * TILT;
    spring.position.set(v.x + v.dir * base * Math.sin(TILT), SEAT_Y + base * Math.cos(TILT), 0);
    add(spring, helixGeo(9, 1.5, 7, len), M.steel);
    // the rocker: a seesaw on its shaft, the cam under the inner end, the adjuster over the valve
    const rocker = new THREE.Group();
    top.add(rocker);
    rocker.position.set(v.dir * 19, ROCK_Y, v.z);
    add(rocker, new THREE.BoxGeometry(ARM * 2, 7, 9), M.black);
    add(rocker, new THREE.CylinderGeometry(6.5, 6.5, 11, 20), M.black).rotation.x = Math.PI / 2;
    add(rocker, new THREE.CylinderGeometry(2.6, 2.6, 7, 10), M.steel).position.set(v.dir * 15, 5, 0);
    const shaft = add(top, new THREE.CylinderGeometry(3.2, 3.2, 40, 12), M.steel);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(v.dir * 19, ROCK_Y, 0);
    return {...v, vg, spring, rocker, len};
  });

  // the spark plug, leaning back out of the head
  const plug = new THREE.Group();
  head.add(plug);
  plug.position.set(0, DECK + 8, -22);
  plug.rotation.x = -50 * D2R;
  add(plug, new THREE.CylinderGeometry(1.6, 1.6, 12, 8), M.steel).position.y = 4;
  add(plug, new THREE.CylinderGeometry(8, 8, 8, 6), M.steel).position.y = 16;
  add(plug, new THREE.CylinderGeometry(5.5, 5.5, 30, 16), M.ceramic).position.y = 35;
  add(plug, new THREE.CylinderGeometry(2.4, 2.4, 9, 8), M.steel).position.y = 54;

  // intake: the runner out of the back of the head to the injection throttle body; exhaust: the header, down the front
  const tube = (pts, r) => shell(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new V3(x, y, z))), 48, r, 18, false), M.black);
  tube([[-34, DECK + 14, 0], [-60, DECK + 22, 0], [-92, DECK + 26, 0]], 11);
  const tb = shell(head, new THREE.CylinderGeometry(16, 16, 32, 28), M.alu);
  tb.rotation.z = Math.PI / 2;
  tb.position.set(-108, DECK + 26, 0);
  const inj = shell(head, new THREE.CylinderGeometry(4.5, 4.5, 24, 12), M.steel);
  inj.position.set(-72, DECK + 42, 0);
  inj.rotation.z = -0.5;
  tube([[34, DECK + 12, 0], [66, DECK + 8, 0], [90, DECK - 30, 0], [98, DECK - 110, 0], [104, -50, 0]], 12);

  // ------------------------------------------------------------ valve train on top: the open cage, the camshaft
  for (const zz of [-18, 18]) {
    for (const xx of [-48, 48]) shell(top, new THREE.BoxGeometry(6, CAGE_TOP - DECK - 40, 6), M.black).position.set(xx, (CAGE_TOP + DECK + 40) / 2, zz);
    shell(top, new THREE.BoxGeometry(102, 6, 6), M.black).position.set(0, CAGE_TOP, zz);
  }
  for (const xx of [-48, 48]) shell(top, new THREE.BoxGeometry(6, 6, 42), M.black).position.set(xx, CAGE_TOP, 0);
  const camG = new THREE.Group();
  top.add(camG);
  camG.position.set(0, CAM_Y, 0);
  const camShaft = add(camG, new THREE.CylinderGeometry(7, 7, 66, 20), M.black);
  camShaft.rotation.x = Math.PI / 2;
  camShaft.position.z = -17;
  for (const v of VALVES) {
    // one lobe per valve, phased so it points up at the rocker when its valve is fully open
    const lg = new THREE.Group();
    camG.add(lg);
    lg.position.z = v.z;
    const peak = (VALVE[v.kind][0] + VALVE[v.kind][1]) / 2;
    lg.rotation.z = (peak / 2) * D2R;
    const sh = new THREE.Shape();
    sh.absellipse(0, VALVE.lift / 2, 12, 12 + VALVE.lift / 2, 0, Math.PI * 2, false, 0);
    add(lg, new THREE.ExtrudeGeometry(sh, {depth: 9, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 1, curveSegments: 32}), M.steel).position.z = -4.5;
  }
  add(camG, gearGeo(28, SPR_B + 1.2, SPR_B - 1.6, 7, 7), M.black).position.z = CHAIN_Z;

  // ------------------------------------------------------------ crankshaft: flywheels, pin, journals, sprocket
  const crank = new THREE.Group();
  root.add(crank);
  const fw = flywheelGeo(52, 13);
  for (const z of [-14.5, 14.5]) add(crank, fw, M.black).position.z = z;
  const pin = add(crank, new THREE.CylinderGeometry(12, 12, 44, 28), M.steel);
  pin.rotation.x = Math.PI / 2;
  pin.position.y = E.r;
  const jf = add(crank, new THREE.CylinderGeometry(13, 13, 22, 28), M.steel);
  jf.rotation.x = Math.PI / 2;
  jf.position.z = 32;
  const jb = add(crank, new THREE.CylinderGeometry(13, 13, 80, 28), M.steel);
  jb.rotation.x = Math.PI / 2;
  jb.position.z = -61;
  add(crank, gearGeo(14, SPR_A + 1.4, SPR_A - 1.4, 7, 6), M.black).position.z = CHAIN_Z;

  // the magneto rotor on the crank's back end
  const magneto = new THREE.Group();
  root.add(magneto);
  const rotor = add(magneto, new THREE.CylinderGeometry(48, 48, 16, 56), M.black);
  rotor.rotation.x = Math.PI / 2;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const mg = add(magneto, new THREE.BoxGeometry(18, 5, 4), M.alu);
    mg.position.set(Math.cos(a) * 36, Math.sin(a) * 36, -9);
    mg.rotation.z = a + Math.PI / 2;
  }
  add(magneto, new THREE.CylinderGeometry(15, 15, 22, 24), M.steel).rotation.x = Math.PI / 2;

  // ------------------------------------------------------------ piston and rod
  const pistonG = new THREE.Group();
  root.add(pistonG);
  add(pistonG, new THREE.CylinderGeometry(E.bore / 2 - 0.5, E.bore / 2 - 0.5, E.comp + E.skirt, 48), M.alu).position.y = (E.comp - E.skirt) / 2;
  for (let k = 0; k < 3; k++) {
    const r = add(pistonG, new THREE.TorusGeometry(E.bore / 2 - 0.3, 1.1, 8, 48), M.blackMatte);
    r.rotation.x = Math.PI / 2;
    r.position.y = E.comp - 4 - k * 4.5;
  }
  add(pistonG, new THREE.CylinderGeometry(7.5, 7.5, E.bore - 8, 16), M.steel).rotation.x = Math.PI / 2;
  const rod = new THREE.Group();
  root.add(rod);
  const beam = add(rod, new THREE.BoxGeometry(12, 1, 8), M.black);
  const big = add(rod, new THREE.CylinderGeometry(16, 16, 14, 28), M.black);
  big.rotation.x = Math.PI / 2;
  const small = add(rod, new THREE.CylinderGeometry(10, 10, 14, 20), M.black);
  small.rotation.x = Math.PI / 2;

  // ------------------------------------------------------------ the cam chain: one instanced link per pitch
  const NL = Math.round(CHAIN.P / 6.35);
  const chain = new THREE.InstancedMesh(new THREE.BoxGeometry((CHAIN.P / NL) * 0.86, 2.6, 6), M.chain, NL);
  chain.position.z = CHAIN_Z;
  chain.castShadow = true;
  chain.frustumCulled = false;
  root.add(chain);
  const dummy = new THREE.Object3D();
  const placeChain = (th) => {
    // the crank turns clockwise seen from the front, so the links run backwards along the loop
    const off = th * D2R * SPR_A;
    for (let i = 0; i < NL; i++) {
      const p = CHAIN.at((i / NL) * CHAIN.P - off);
      dummy.position.set(p.x, p.y, 0);
      dummy.rotation.set(0, 0, p.ang);
      dummy.updateMatrix();
      chain.setMatrixAt(i, dummy.matrix);
    }
    chain.instanceMatrix.needsUpdate = true;
  };

  // ------------------------------------------------------------ overlays: the piston's arrow, the crank's arcs
  const arrow = new THREE.Group();
  root.add(arrow);
  const ashaft = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 34, 12), M.red);
  ashaft.position.y = -8;
  const atip = new THREE.Mesh(new THREE.ConeGeometry(8, 20, 18), M.red);
  atip.position.y = 17;
  arrow.add(ashaft, atip);
  arrow.position.set(-74, DECK - 66, 0);
  arrow.renderOrder = 5;
  const arcs = new THREE.Group();
  arcs.position.z = 48;
  root.add(arcs);
  for (const a0 of [0, Math.PI]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(64, 3.4, 8, 48, Math.PI * 0.62), M.red);
    arc.rotation.z = a0;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(9, 20, 16), M.red);
    const ta = a0 + Math.PI * 0.62;
    tip.position.set(Math.cos(ta) * 64, Math.sin(ta) * 64, 0);
    tip.rotation.z = ta;
    arcs.add(arc, tip);
  }
  arcs.renderOrder = 5;

  const CHARGE_COL = [new THREE.Color('#3f8de0'), new THREE.Color('#5d6670'), new THREE.Color('#ff6a1f'), new THREE.Color('#8b8f95')];
  const tmp = new V3();

  // the isolate fade: a see-through twin of every material, worn by the shells while they go
  const GHOST = new Map(
    Object.values(M).map((m) => {
      const g = m.clone();
      g.transparent = true;
      g.depthWrite = false;
      return [m, g];
    }),
  );
  root.traverse((m) => m.isMesh && (m.userData.mat0 = m.material));
  const ghosted = new Set();

  // cutaway: 'glass' (the back halves, clear liner), 'section' (everything ahead of z = 0 cut away, moving parts too),
  // 'solid' (the front halves back on, the liner opaque)
  const CLIP = new THREE.Plane(new V3(0, 0, -1), 0);
  let cutNow = 'glass';
  let glassOpacity = 0.16;
  const clipMats = () => [...Object.values(M), ...GHOST.values(), charge.material];
  const setCut = (mode) => {
    if (mode === cutNow) return;
    cutNow = mode;
    const section = mode === 'section';
    for (const m of clipMats()) {
      m.clippingPlanes = section ? [CLIP] : null;
      // no caps: a cut part shows its inside, so both faces draw while the section is on
      if (m !== M.glass) m.side = section ? THREE.DoubleSide : THREE.FrontSide;
      m.needsUpdate = true;
    }
    const solid = mode === 'solid';
    M.glass.color.set(solid ? '#2b2d31' : '#ffffff');
    M.glass.opacity = solid ? 0.94 : glassOpacity;
    M.glass.depthWrite = solid;
  };
  const setRefract = (on) => {
    glassOpacity = on ? 0.16 : 0.05;
    M.glass.envMapIntensity = on ? 1.6 : 0.3;
    if (cutNow !== 'solid') M.glass.opacity = glassOpacity;
  };

  /** ops: charge (0..1), arrows (0..1), solo (bool: the shells away, the mechanism alone), fade (0..1 with solo: how
   *  far the shells have gone; 1, the default, hides them), fire (0..1: with the charge off, the burn still lights the
   *  bore), explode (0..1: the engine apart in layers) */
  const update = (th, ops = {}) => {
    for (const m of ghosted) m.material = m.userData.mat0;
    ghosted.clear();
    const solo = !!ops.solo;
    const aRest = solo ? 1 - Math.min(1, Math.max(0, ops.fade ?? 1)) : 1;
    const ex = ops.explode ?? 0;
    const L = layers(ex);
    top.position.y = L.top;
    head.position.y = L.head;
    cylG.position.y = L.cyl;
    caseBack.position.z = -L.case;
    caseFront.position.z = L.case;
    magneto.position.z = -88 - L.mag;

    const cAng = -th * D2R; // clockwise seen from the front
    crank.rotation.z = cAng;
    magneto.rotation.z = cAng;
    camG.rotation.z = cAng / 2;
    const {s, P} = piston(th);
    pistonG.position.y = s;
    const a = new V3(P[0], P[1], 0);
    const b = new V3(0, s, 0);
    tmp.subVectors(b, a);
    const len = tmp.length();
    rod.position.copy(a).add(b).multiplyScalar(0.5);
    rod.rotation.set(0, 0, Math.atan2(tmp.y, tmp.x) - Math.PI / 2);
    beam.scale.y = len - 20;
    big.position.y = -len / 2;
    small.position.y = len / 2;

    // the charge column and its colour by stroke
    const ps = psi(th);
    const crown = s + E.comp;
    charge.position.y = (crown + DECK) / 2;
    charge.scale.y = Math.max(1, DECK - crown);
    const key = chargeOf(ps);
    charge.material.color.copy(CHARGE_COL[key]);
    const glow = key === 2 ? Math.min(1, pressure(ps) / 40) : 0;
    const chargeOn = ops.charge ?? 1;
    const fireOn = ops.fire ?? 0;
    charge.material.opacity = chargeOn * (key === 2 ? 0.35 + 0.45 * glow : key === 0 ? 0.32 : 0.22);
    charge.visible = chargeOn > 0.01;
    if (fireOn > 0 && chargeOn <= 0.01 && key === 2) {
      charge.material.opacity = fireOn * (0.35 + 0.45 * glow);
      charge.visible = true;
    }
    if (ex > 0.001) charge.visible = false;

    // valves open by their lift along their own axes, springs squeeze, rockers rock
    for (const v of valves) {
      const Lv = (v.kind === 'in' ? liftIn(ps) : liftEx(ps)) * VALVE.lift;
      v.vg.position.set(v.x - v.dir * Math.sin(TILT) * Lv, SEAT_Y - Math.cos(TILT) * Lv, 0);
      v.spring.scale.y = (v.len - Lv) / v.len;
      v.rocker.rotation.z = (-v.dir * Lv) / ARM;
    }
    placeChain(th);
    chain.visible = ex < 0.002;

    // the arrow beside the cylinder: the way the piston is heading, strongest mid-stroke
    const vel = piston(th + 2).s - s;
    const arrowsOn = ops.arrows ?? 1;
    arrow.rotation.z = vel > 0 ? 0 : Math.PI;
    arrow.scale.setScalar(arrowsOn * Math.min(1, Math.abs(vel) / 0.8));
    arrow.visible = arrowsOn * Math.abs(vel) > 0.05 && ex < 0.002;
    arcs.rotation.z = cAng * 0.25;
    arcs.visible = arrowsOn > 0.01 && ex < 0.002 && !solo;

    for (const f of frontShells) f.visible = cutNow === 'solid';
    // isolate: the shells go (fade 1) or stay see-through (fade below 1)
    for (const m of shells) m.visible = !solo || aRest > 0.001;
    if (solo && aRest > 0.001) {
      for (const [m0, g] of GHOST) g.opacity = (m0.transparent ? m0.opacity : 1) * aRest;
      for (const m of shells) {
        if (GHOST.has(m.userData.mat0)) {
          m.material = GHOST.get(m.userData.mat0);
          ghosted.add(m);
        }
      }
    }
  };
  root.scale.setScalar(SCALE);
  return {root, update, M, setCut, setRefract, CLIP};
}
