// Our light rippling now and then (owner, 2026-12-13): every so often a ring of change runs out
// across our structures, swelling the cubes it passes in size and washing them in colour, then
// easing off. Smooth: nothing jumps, flashes or blinks. Each stretch has its own source and its
// own time, from where it stands, so they never ripple together. Needs `hash2` (the `hash` chunk,
// which `chaos` brings).
struct Ripple {
    scale: f32,
    /** How far the ring is lifting this cube, 0 to 1: the colour wash follows it. */
    wave: f32,
};

const RIPPLE_EVERY = 9.0;
const RIPPLE_SPEED = 16.0;
const RIPPLE_WIDTH = 9.0;
const RIPPLE_REACH = 90.0;
const RIPPLE_SWELL = 0.4;
const RIPPLE_BLOCK = 120.0;

fn rippleOf(centre: vec3<f32>, time: f32) -> Ripple {
    var out: Ripple;
    out.scale = 1.0;
    out.wave = 0.0;
    let zone = floor(centre.xz / RIPPLE_BLOCK);
    let own = hash2(zone);
    let source = (zone + vec2<f32>(0.25 + 0.5 * hash2(zone + vec2<f32>(3.1, 0.0)), 0.25 + 0.5 * hash2(zone + vec2<f32>(7.7, 0.0)))) * RIPPLE_BLOCK;
    let period = RIPPLE_EVERY * (0.8 + 0.6 * own);
    let t = time + own * 47.0;
    let age = t - floor(t / period) * period;
    let front = age * RIPPLE_SPEED;
    let band = (length(centre.xz - source) - front) / RIPPLE_WIDTH;
    let env = exp(-band * band) * (1.0 - smoothstep(0.6 * RIPPLE_REACH, RIPPLE_REACH, front));
    out.wave = env;
    // a swell on the crest, a little under on either side
    out.scale = 1.0 + RIPPLE_SWELL * env * cos(band * 2.2);
    return out;
}
