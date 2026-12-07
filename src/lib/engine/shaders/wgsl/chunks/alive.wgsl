#include<hash>
#include<turn>

// The street coming alive (`visit/street/alive.ts`, whose numbers these are): from IRIS's front
// down the street the city wakes: the ground heaves like a sea, each building meets its fate
// (decays, cubes coming loose and falling; grows tentacles; or twists), and it turns red. Behind
// you the street falls away a stretch at a time; at the shut end the shutter gives way, the
// building behind it falls and the city beyond sinks into a chasm; and the arches behind the
// street give way under the train. Needs `marks`, `fall`, `wreck` and `streetLine`.
const ALIVE_FROM = 150.0;
const ALIVE_SPEED = 12.0;
const ALIVE_RAMP = 3.0;
const ALIVE_HEAVE = 0.9;
const ALIVE_LOW = 9.5;
const ALIVE_LOOSE = 0.35;
const ALIVE_DECAY = 10.0;
const STREET_HALF = 11.25;
const FATE_SALT = 61.73;
const WAYS_U0 = -58.0;
const WAYS_U1 = -11.0;
const WAYS_S0 = 36.0;
const WAYS_S1 = 80.0;
const WAYS_SWAY = 0.1;
const FALL_SPEED = 30.0;
const FALL_G = 30.0;
const FALL_GONE = 3.5;
const FIRST_FOOT = 124.0;
const FIRST_TOP = 148.5;
const FALL_FOOT = vec4<f32>(90.0, 70.0, 47.0, -6.0);
const FALL_TOP = vec4<f32>(124.0, 90.0, 70.0, 47.0);
const SPAN_U0 = -92.0;
const SPAN_U1 = -29.0;
const SPAN_HALF = 4.5;
const RAIL_S = 30.0;
const CLIFF_NEAR = -17.25;
const CLIFF_BACK = -33.0;
const CLIFF_FAR = -73.0;
const CLIFF_HALF = 100.0;
const CLIFF_SINK = 6.0;
const CLIFF_SHALLOW = 40.0;
const CLIFF_DEEP = 160.0;

/** A building's fate from its seed: under 0.4 it decays, under 0.7 it grows tentacles, else it twists. */
fn fateOf(seed: f32) -> f32 {
    return fract(seed * FATE_SALT);
}

/** Where `p` is on the street's grid: along it (`s`) and across it (`u`). */
fn streetAt(p: vec3<f32>) -> vec2<f32> {
    let line = shaderUniforms.streetLine;
    let rel = p.xz - line.xy;
    return vec2<f32>(dot(rel, line.zw), dot(rel, vec2<f32>(-line.w, line.z)));
}

/** Seconds the city has been alive at `p` (under 0: not yet). */
fn aliveFor(p: vec3<f32>) -> f32 {
    let alive = shaderUniforms.marks.z;
    if (alive < 0.0) {
        return -1.0;
    }
    return alive - max(ALIVE_FROM - streetAt(p).x, 0.0) / ALIVE_SPEED;
}

/** How turned `p` is: by the world's own front, or by the city coming alive round you. */
fn streetAnger(p: vec3<f32>) -> f32 {
    return max(angerAt(p), clamp(aliveFor(p) / ALIVE_RAMP, 0.0, 1.0));
}

/** A cube's own number, the same every frame. */
fn cubeHash(centre: vec3<f32>) -> f32 {
    return hash2(vec2<f32>(centre.x + centre.y * 7.13, centre.z - centre.y * 3.71));
}

/** How much of its sway a building at `p` has: little by the narrow ways behind the street's row. */
fn swayAt(p: vec3<f32>) -> f32 {
    let at = streetAt(p);
    let close = at.y > WAYS_U0 && at.y < WAYS_U1 && at.x > WAYS_S0 && at.x < WAYS_S1;
    return select(1.0, WAYS_SWAY, close);
}

struct Alive {
    lift: f32,
    drop: f32,
    scale: f32,
};

/** How a cube at `centre` has moved by now: heaving, come loose and falling, or gone down. */
fn aliveOf(centre: vec3<f32>, seed: f32, exempt: bool, time: f32) -> Alive {
    var out: Alive;
    out.lift = 0.0;
    out.drop = 0.0;
    out.scale = 1.0;
    if (exempt) {
        return out;
    }
    let at = streetAt(centre);
    let inside = abs(at.y) < STREET_HALF - 0.1;
    let ground = inside && centre.y < ALIVE_LOW;
    let h = cubeHash(centre);
    let alive = aliveFor(centre);
    if (alive > 0.0) {
        let k = clamp(alive / ALIVE_RAMP, 0.0, 1.0);
        if (ground) {
            // the ground rolls like a sea
            out.lift = k * ALIVE_HEAVE * (sin(at.x * 0.35 - time * 1.7 + at.y * 0.15) + 0.6 * sin(at.y * 0.45 + at.x * 0.12 + time * 1.1));
        } else if (fateOf(seed) < 0.4 && h < ALIVE_LOOSE) {
            // a decaying building: cubes come loose, one by one, and fall
            let loose = alive - 1.0 - h / ALIVE_LOOSE * ALIVE_DECAY;
            if (loose > 0.0) {
                out.drop = 0.5 * FALL_G * loose * loose;
                out.scale = 1.0 - smoothstep(FALL_GONE - 1.0, FALL_GONE, loose);
            }
        }
    }
    // behind you, the street falls away a stretch at a time, from its far end toward you: the
    // first as the city wakes (on its clock), the rest as you leave them
    if (inside) {
        let fall = shaderUniforms.fall;
        let feet = FALL_FOOT;
        let tops = FALL_TOP;
        var clock = -1.0;
        var top = 0.0;
        if (at.x >= FIRST_FOOT && at.x < FIRST_TOP) {
            clock = shaderUniforms.marks.z;
            top = FIRST_TOP;
        }
        for (var i = 0; i < 4; i++) {
            if (at.x >= feet[i] && at.x < tops[i]) {
                clock = fall[i];
                top = tops[i];
            }
        }
        if (clock >= 0.0) {
            let gone = clock - (top - at.x) / FALL_SPEED - h * 0.3;
            if (gone > 0.0) {
                out.drop += 0.5 * FALL_G * gone * gone;
                out.scale *= 1.0 - smoothstep(FALL_GONE - 1.0, FALL_GONE, gone);
            }
        }
    }
    // the arches behind the street give way under the train, from the tunnel's mouth outward
    let span = shaderUniforms.wreck.x;
    if (span >= 0.0 && abs(at.x - RAIL_S) < SPAN_HALF + 0.1 && at.y > SPAN_U0 && at.y < SPAN_U1) {
        let gone = span - (SPAN_U1 - at.y) / FALL_SPEED - h * 0.25;
        if (gone > 0.0) {
            out.drop += 0.5 * FALL_G * gone * gone;
            out.scale *= 1.0 - smoothstep(FALL_GONE - 2.0, FALL_GONE - 1.0, gone);
        }
    }
    // past the shutter: the building gives way, and the city beyond sinks into the chasm
    let shutter = shaderUniforms.marks.w;
    if (shutter >= 0.0 && at.x < CLIFF_NEAR && at.x > CLIFF_FAR && abs(at.y) < CLIFF_HALF) {
        if (at.x > CLIFF_BACK) {
            let gone = shutter - h * 0.8;
            if (gone > 0.0) {
                out.drop += 0.5 * FALL_G * gone * gone;
                out.scale *= 1.0 - smoothstep(FALL_GONE - 1.0, FALL_GONE, gone);
            }
        } else {
            let sunk = clamp((shutter - fract(seed * 13.7) * 1.5 - (CLIFF_NEAR - at.x) / 60.0) / CLIFF_SINK, 0.0, 1.0);
            out.drop += mix(CLIFF_SHALLOW, CLIFF_DEEP, fract(seed * 7.3)) * smoothstep(0.0, 1.0, sunk);
        }
    }
    return out;
}
