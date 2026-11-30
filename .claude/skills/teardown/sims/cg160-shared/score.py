"""Score for the Honda CG 160 four-stroke explorer: a cool bed (Am9 chords, 92 bpm) at one level the whole way, a soft
low thump on every combustion (one every 720 degrees of crank, so the beat tightens when the operator opens the
throttle), a quiet click on every operator move, a rising air under the throttle drag, and a long air as the engine
comes apart and another as it goes back together.

    python run_sfx.py sims/cg160-shared/score.py

Every time comes from ../cg160-film/timeline.json; the crank model mirrors cg160-shared/film.js (rpmAt, TH0, 1/40).
"""

import os

from sfx.score_kit import airy, bed, chords, hz, thud
from sfx.synth import click

TIMELINE = "../cg160-film/timeline.json"
OUT = os.path.join(os.environ.get("TEARDOWN_OUT", "teardown-out"), "cg160-score.wav")
TARGET_LUFS = -14.0
SEED = 17

CHORDS = chords("Am9:A2 E3 G3 B3 C4/A1", "Fmaj7:F2 C3 E3 A3/F1", "Cmaj7:C3 E3 G3 B3/C2", "G6:G2 D3 E3 B3/G1")
MOTIF = [(0.5, hz("E5")), (1.5, hz("C5")), (2.5, hz("B4"))]
RPM = (1400.0, 4800.0, 1.4)
PLAY = 40
TH0 = 560.0


def smoother(x):
    u = min(1.0, max(0.0, x))
    return u * u * u * (u * (u * 6 - 15) + 10)


def rpm_at(t, t0):
    a, b, d = RPM
    return a + (b - a) * smoother((t - t0) / d)


def combustions(dur, t0, dt=1 / 480):
    """Every time the crank passes a firing TDC (a multiple of 720 degrees), integrated like film.js does."""
    out, th, t, nxt = [], TH0, 0.0, 720.0
    while t < dur:
        th += rpm_at(t + dt / 2, t0) / 60 * 360 * dt / PLAY
        if th >= nxt:
            out.append(t)
            nxt += 720
        t += dt
    return out


def score(mix, tl):
    dur = tl["duration"]
    b = tl["beats"]
    left, right, low, drums = bed(dur, 92, CHORDS, MOTIF, motif_voice="epiano", kicks=(0, 2.5), snares=(), hats=8, swing=0.0, keys_vel=0.7, keys_lp=3600)
    mix.put_stereo(0, left, right, 0.12)
    mix.put(0, low, 0.12)
    mix.put(0, drums, 0.04)
    for t in combustions(dur - 0.3, b["throttle"]):
        mix.put(t, thud(62, 0.05, 0.3), 0.06)
    for name in ("front", "section", "cyl", "glass", "head", "throttle", "side", "apart", "together", "hero"):
        mix.put(b[name], click(2400, 0.025), 0.055)
    mix.put(b["throttle"], airy(RPM[2] + 0.6, 400, 1600, 0.6), 0.03)
    for name in ("front", "cyl", "head", "side", "hero"):
        mix.put(b[name], airy(1.2, 700, 1500, 0.6), 0.018)
    mix.put(b["apart"], airy(2.8, 300, 1200, 0.6), 0.03)
    mix.put(b["together"], airy(2.4, 1200, 300, 0.6), 0.03)
