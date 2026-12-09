#include<hash>

// The world built round you as you arrive (`engine/effects/build.ts`, whose numbers these are):
// the ground spreads from the feet, then everything rises out of it, bottom up, behind a
// rippling front. A cube comes in as the front reaches it, a little too big, and burns bright
// for a moment after. How the rising is paced (`builtShape`: hold, travel, reach, rise; and
// `builtEase`, and `builtScatter` for patches that each start in their own moment) is the skin's.
const BUILD_SPREAD = 110.0;
const BUILD_GROUND = 2.0;
const BUILD_RIPPLE = 0.3;
const BUILD_POP = 0.35;
const BUILD_GLOW = 0.8;

struct Built {
    scale: f32,
    glow: f32,
};

/** A cube `since` seconds after the front reached it (under 0: not yet). */
fn comeIn(since: f32) -> Built {
    var out: Built;
    let t = clamp(since / BUILD_POP, 0.0, 1.0);
    // in from nothing, past its size, and back
    out.scale = t * (1.0 + 0.25 * sin(t * 3.14159));
    out.glow = select(0.0, 1.0 - smoothstep(0.0, BUILD_GLOW, since), since > 0.0);
    return out;
}

fn builtOf(p: vec3<f32>) -> Built {
    let elapsed = shaderUniforms.built;
    if (elapsed > 1000.0) {
        return Built(1.0, 0.0);
    }
    let focus = shaderUniforms.builtFocus;
    let shape = shaderUniforms.builtShape;
    let dist = length(p.xz - focus.xz);
    let up = p.y - focus.y;
    let ripple = BUILD_RIPPLE * sin(p.x * 0.11 + p.z * 0.07) * sin(p.z * 0.09 - p.x * 0.05);
    // a cube a hair before or after its neighbours, so the front sparkles
    let jitter = (hash2(p.xz * 0.7 + vec2<f32>(p.y * 1.3)) - 0.5) * 0.08;
    // the ground spreads from the feet; then, after a breath, everything rises out of it
    let scatter = shaderUniforms.builtScatter * hash2(floor(p.xz / 26.0));
    let rising = scatter + shape.x + min(dist, shape.z) / shape.y + shape.w * (1.0 - exp(-max(up, 0.0) / shaderUniforms.builtEase)) + ripple;
    let at = select(rising, dist / BUILD_SPREAD, up < BUILD_GROUND) + jitter;
    return comeIn(elapsed - at);
}
