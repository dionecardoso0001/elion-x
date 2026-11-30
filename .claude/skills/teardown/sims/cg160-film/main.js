// Honda CG 160 · Motor 4 Tempos explorer film. Shared code in ../cg160-shared; the kit's runtime is imported here
// only, so the live page bundles without it.
import {runSim} from '../kit/runtime.js';
import {DEFAULTS, makeFilm} from '../cg160-shared/film.js';

runSim(DEFAULTS, makeFilm());
