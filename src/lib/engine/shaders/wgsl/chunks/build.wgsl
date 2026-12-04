#include<hash>

// The world built round you as you arrive (`engine/effects/build.ts`, whose numbers these are):
// the ground spreads from the feet, then everything rises out of it, bottom up, behind a
// rippling front. A cube comes in as the front reaches it, a little too big, and burns bright
// for a moment after.
const BUILD_SPREAD = 110.0;
const BUILD_GROUND = 2.0;
const BUILD_HOLD = 1.4;
const BUILD_TRAVEL = 90.0;
const BUILD_REACH = 220.0;
const BUILD_RISE = 3.0;
const BUILD_EASE = 70.0;
const BUILD_RIPPLE = 0.3;
const BUILD_POP = 0.35;
const BUILD_GLOW = 0.8;

struct Built {
    scale: f32,
    glow: f32,
};

fn builtOf(p: vec3<f32>) -> Built {
    var out: Built;
    out.scale = 1.0;
    out.glow = 0.0;
    let elapsed = shaderUniforms.built;
    if (elapsed > 1000.0) {
        return out;
    }
    let focus = shaderUniforms.builtFocus;
    let dist = length(p.xz - focus.xz);
    let up = p.y - focus.y;
    let ripple = BUILD_RIPPLE * sin(p.x * 0.11 + p.z * 0.07) * sin(p.z * 0.09 - p.x * 0.05);
    // a cube a hair before or after its neighbours, so the front sparkles
    let jitter = (hash2(p.xz * 0.7 + vec2<f32>(p.y * 1.3)) - 0.5) * 0.08;
    // the ground spreads from the feet; then, after a breath, everything rises out of it
    let rising = BUILD_HOLD + min(dist, BUILD_REACH) / BUILD_TRAVEL + BUILD_RISE * (1.0 - exp(-max(up, 0.0) / BUILD_EASE)) + ripple;
    let at = select(rising, dist / BUILD_SPREAD, up < BUILD_GROUND) + jitter;
    let since = elapsed - at;
    let t = clamp(since / BUILD_POP, 0.0, 1.0);
    // in from nothing, past its size, and back
    out.scale = t * (1.0 + 0.25 * sin(t * 3.14159));
    out.glow = select(0.0, 1.0 - smoothstep(0.0, BUILD_GLOW, since), since > 0.0);
    return out;
}
