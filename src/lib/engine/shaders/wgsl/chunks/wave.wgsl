#include<noise>

// The glitch as one pulse (owner, 2026-12-26: "a pulse from the bottom up, slow while it runs, the
// voxels discontinuous so it reads as a wave moving through them without distorting them"). Every
// `WAVE_EVERY` seconds a single crest starts at the ground and climbs to the top over `WAVE_RUN`,
// easing in and out so it is slow while it runs. Where it passes, each whole cube is leaned aside
// along one fixed heading (a swell, with a small trough behind it) and reddens; a cube is only
// moved, never thinned, shrunk, sheared or blinked out. Smooth: no beats, no per-cube chance.
const WAVE_EVERY = 8.0;
const WAVE_RUN = 5.0;
/** How far the pulse leans a cube of the city; a person's is `reach` less. */
const WAVE_REACH = 0.5;

struct Wave {
    shift: vec3<f32>,
    /** How far this cube is under the crest, 0 to 1, times the strength: the colour follows it. */
    glow: f32,
};

/**
 * The pulse at `centre`, `k` of the way (0 to 1) to its strongest, at `time`. `up` is how high the
 * cube stands above the ground, `span` how tall the thing is that the pulse climbs, `reach` how far it leans.
 */
fn waveOf(centre: vec3<f32>, k: f32, up: f32, span: f32, reach: f32, time: f32) -> Wave {
    var out: Wave;
    out.shift = vec3<f32>(0.0);
    out.glow = 0.0;
    if (k <= 0.0) {
        return out;
    }
    let c = clamp(k, 0.0, 1.0);
    // one pulse a cycle, each stretch of the city a little behind its neighbours so it never lands all at once
    let lag = noise3(vec3<f32>(centre.x * 0.012, 1.3, centre.z * 0.012)) * 1.5;
    let t = time - lag;
    let age = t - floor(t / WAVE_EVERY) * WAVE_EVERY;
    let run = age / WAVE_RUN;
    if (run >= 1.0) {
        return out;
    }
    // slow at the start and the end, quickest in the middle
    let front = (-0.15 + 1.3 * smoothstep(0.0, 1.0, run)) * span;
    let band = (up - front) / (span * 0.14 + 0.35);
    let env = exp(-band * band) * (1.0 - smoothstep(0.85, 1.0, run)) * smoothstep(0.0, 0.1, run);
    let heading = noise3(vec3<f32>(centre.x * 0.02, 3.7, centre.z * 0.02)) * 12.566;
    // a swell on the crest and a small trough behind it, so it reads as a wave moving through
    let lean = env * cos(band * 1.6) * reach * c;
    out.shift = vec3<f32>(cos(heading), 0.0, sin(heading)) * lean;
    out.glow = env * c;
    return out;
}
