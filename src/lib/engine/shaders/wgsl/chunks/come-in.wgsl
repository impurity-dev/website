// How one cube comes in when something is built (`engine/effects/build.ts` holds the numbers):
// from nothing, a little past its size and back, burning bright for a moment after. Shared by
// the world's build and your arms' (`engine/viewmodel/form.ts`).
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
