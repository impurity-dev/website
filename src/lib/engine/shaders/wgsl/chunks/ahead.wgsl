// The way in laid down ahead of the train (`AHEAD` in `visit/street/approach.ts`, whose numbers
// these are): the board first, then each structure in its own moment, bottom up, so that many
// are going up at once.
const FRONT_NONE = -100000.0;
const AHEAD_LEAD = 270.0;
const AHEAD_BOARD = 80.0;
const AHEAD_PACE = 70.0;
const AHEAD_STAGGER = 1.6;
const AHEAD_RISE = 1.8;
const AHEAD_EASE = 14.0;

/** A cube `ahead` of the train, at height `y`, of the structure numbered `seed`. */
fn aheadBuiltOf(ahead: f32, y: f32, seed: f32) -> Built {
    if (y < 1.0) {
        return comeIn((AHEAD_LEAD + AHEAD_BOARD - ahead) / AHEAD_PACE);
    }
    let own = fract(seed * 43.7) * AHEAD_STAGGER;
    let rise = AHEAD_RISE * (1.0 - exp(-max(y, 0.0) / AHEAD_EASE));
    return comeIn((AHEAD_LEAD - ahead) / AHEAD_PACE - own - rise);
}
