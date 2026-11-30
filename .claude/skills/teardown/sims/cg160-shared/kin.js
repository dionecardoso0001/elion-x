// Honda CG 160 kinematics for the four-stroke explorer: one cylinder, the exact slider-crank, valve lift over the
// 720° cycle and a chamber pressure model good enough to draw the indicator diagram. Engine space is millimetres:
// crank axis on z (+z toward the viewer), y up, x along the bike (exhaust side +x, intake side -x).
//
// Real (Honda spec sheet, CG 160 2025, petrol): bore 57.3 mm, stroke 63.0 mm, 162.7 cm³, compression 9.5:1,
// 14.4 cv at 8,000 rpm, 1.41 kgf·m at 6,750 rpm. Checked by hand: π/4 × 5.73² × 6.30 = 162.5 cm³.
// Modelled, not published: the rod length, the piston's compression height and skirt, the valve timing and lift.
export const SPEC = {bore: 57.3, stroke: 63.0, cc: 162.7, cr: 9.5, cv: 14.4, cvRpm: 8000, kgfm: 1.41, kgfmRpm: 6750};
export const E = {bore: SPEC.bore, r: SPEC.stroke / 2, rod: 107, comp: 25, skirt: 18, cr: SPEC.cr};
// the head face: 1 mm above the crown at TDC
E.deck = E.r + E.rod + E.comp + 1;
export const STROKE = 2 * E.r;
const mod = (a, m) => ((a % m) + m) % m;

/** the crank pin at crank angle th: clockwise from +y, seen from the front (+z) */
export const pinXY = (th) => {
  const a = (th * Math.PI) / 180;
  return [E.r * Math.sin(a), E.r * Math.cos(a)];
};
/** the piston pin's height s above the crank axis, and the crank pin P */
export const piston = (th) => {
  const P = pinXY(th);
  return {s: P[1] + Math.sqrt(E.rod * E.rod - P[0] * P[0]), P};
};
export const S_TDC = E.r + E.rod;
export const S_BDC = E.rod - E.r;
/** phase in degrees after the firing TDC: 0-180 combustion, 180-360 exhaust, 360-540 intake, 540-720 compression */
export const psi = (th) => mod(th, 720);
export const STROKES = ['COMBUSTÃO', 'ESCAPE', 'ADMISSÃO', 'COMPRESSÃO'];
export const strokeIndex = (ps) => Math.floor(mod(ps, 720) / 180);

// valves (modelled): lift 0..1 as a smooth bump between opening and closing, degrees after the firing TDC
export const VALVE = {ex: [140, 380], in: [340, 580], lift: 7};
const bump = (ps, [a, b]) => {
  const x = mod(ps - a, 720) / (b - a);
  return x >= 0 && x <= 1 ? Math.sin(Math.PI * x) ** 2 : 0;
};
export const liftEx = (ps) => bump(ps, VALVE.ex);
export const liftIn = (ps) => bump(ps, VALVE.in);
/** piston position as a fraction of the stroke from TDC (0 at TDC, 1 at BDC), at phase ps */
export const pistonFrac = (ps) => {
  const a = (ps * Math.PI) / 180;
  const sp = E.r * Math.cos(a) + Math.sqrt(E.rod * E.rod - (E.r * Math.sin(a)) ** 2);
  return (S_TDC - sp) / STROKE;
};
/** cylinder volume in units of the clearance volume (1 at TDC, cr at BDC) */
export const volume = (ps) => 1 + (E.cr - 1) * pistonFrac(ps);
/** chamber pressure in bar: a polytropic compression, a fast burn just after TDC, a polytropic expansion */
export const pressure = (ps) => {
  ps = mod(ps, 720);
  const V = volume(ps);
  if (ps >= 360 && ps < 540) return 0.9;
  if (ps >= 180 && ps < 360) return 1.1 + 0.4 * Math.max(0, 1 - (ps - 180) / 40);
  if (ps >= 540) return Math.max(0.9, 0.95 * Math.pow(E.cr / V, 1.32));
  // combustion: the burn rises over the first 10 degrees, then the gas expands
  const comp = 0.95 * Math.pow(E.cr / V, 1.32);
  const burn = 50 * Math.pow(1 / V, 1.28);
  const k = Math.min(1, ps / 10);
  return Math.max(1.1, comp + (burn - comp) * (k * k * (3 - 2 * k)));
};
/** the charge colour key: 0 air & fuel, 1 compressed, 2 combustion, 3 exhaust */
export const chargeOf = (ps) => {
  ps = mod(ps, 720);
  if (ps < 60) return 2;
  if (ps < 360) return 3;
  if (ps < 540) return 0;
  return 1;
};
