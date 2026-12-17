// The street coming alive (`visit/street/alive.ts`, whose numbers these are): from FOUR NINES' front
// down the street the city wakes: the ground heaves like a sea, each building meets its fate
// (decays, cubes dissolving; grows tentacles; or twists), and it turns red. Behind you the street
// and the buildings beside it collapse a stretch at a time; at the shut end the shutter's building
// gives way and the city beyond sinks into a chasm; and the arches behind the street give way
// under the train. Nothing passes through anything: what falls goes straight down, a whole slab
// at a time, and in any column a lower cube never lets go after a higher one; but the quarter
// under the roofs is sucked down into a pit, violently. Needs `marks`, `fall`, `wreck`, `pit` and
// `streetLine`.
const ALIVE_FROM = 300.0;
const ALIVE_SPEED = 12.0;
const ALIVE_RAMP = 3.0;
const ALIVE_HEAVE = 0.9;
const ALIVE_LOW = 9.5;
const ALIVE_LOOSE = 0.35;
const ALIVE_DECAY = 10.0;
const STREET_HALF = 15.75;
const FATE_SALT = 61.73;
const WAYS_U0 = -62.5;
const WAYS_U1 = -15.5;
const WAYS_S0 = 36.0;
const WAYS_S1 = 80.0;
const WAYS_SWAY = 0.1;
const FLOOR_Y = 0.5;
const FALL_SPEED = 40.0;
const FALL_SLAB = 3.0;
const FALL_JITTER = 0.5;
const FALL_RISE = 0.035;
const FALL_WARN = 0.25;
const FALL_G = 70.0;
const FALL_YANK = 8.0;
const FALL_GONE = 1.6;
const DISSOLVE = 1.6;
const COLLAPSE_OUT = 35.75;
const COLLAPSE_LEFT = 80.0;
const GLITCH_RATE = 3.0;
const GLITCH_STEP = 0.375;
const GLITCH_REACH = 1.4;
const FIRST_FOOT = 274.0;
const FIRST_TOP = 298.5;
const FALL_FOOT = vec4<f32>(90.0, 70.0, 47.0, -6.0);
const FALL_TOP = vec4<f32>(274.0, 90.0, 70.0, 47.0);
const SPAN_U0 = -96.5;
const SPAN_U1 = -33.5;
const SPAN_HALF = 4.5;
const SPAN_SPEED = 120.0;
const SPAN_GONE = 0.6;
const RAIL_S = 30.0;
const CLIFF_NEAR = -12.0;
const CLIFF_BACK = -33.0;
const CLIFF_FAR = -73.0;
const CLIFF_HALF = 100.0;
const CLIFF_SINK = 6.0;
const CLIFF_AT = 11.3;
const CLIFF_SHALLOW = 160.0;
const CLIFF_DEEP = 320.0;
const SHUTTER_S0 = -18.75;
const SHUTTER_S1 = -18.0;
const SHUTTER_HALF = 7.5;
const SHUTTER_HIGH = 10.5;
const SHUTTER_STRIP = 1.5;
const SHUTTER_GONE = 4.5;
const SHUTTER_HOLD = 1.1;
const SHUTTER_CAP = 6.1;
const SHUTTER_AFTER = 10.2;
const BREACH_S0 = -20.5;
const BREACH_END = -68.0;
const BREACH_EDGE = -55.0;
const BREACH_HALF = 7.0;
const BREACH_FLOOR = 0.5;
const BREACH_DROP = 1.5;
const BREACH_LAST = 4.9;
const BREACH_FAR = 10.0;
const BREACH_NEAR = 30.0;
// the great mouth's middle (`GREAT` in `mouth.ts`)
const MOUTH_S = -105.0;
const MOUTH_U = 0.0;
const MOUTH_Y = -300.0;
const PIT_U0 = -96.0;
const PIT_U1 = -36.5;
const PIT_S0 = 5.0;
const PIT_S1 = 78.5;
const PIT_HIGH = 22.5;
const PIT_U = -62.5;
const PIT_S = 56.0;
const PIT_SPEED = 16.0;
const PIT_WARN = 0.3;
const PIT_YANK = 8.0;
const PIT_G = 70.0;
const PIT_GONE = 1.8;
const PIT_RISE = 0.02;
const PIT_JITTER = 0.4;
const PIT_WIND = 3.0;
const KEPT = array<vec4<f32>, 5>(vec4<f32>(-99.3, -82.0, 44.5, 65.0), vec4<f32>(-81.0, -65.5, 47.0, 61.0), vec4<f32>(-97.5, -69.0, 35.5, 43.5), vec4<f32>(-71.0, -65.0, 35.5, 40.5), vec4<f32>(-51.0, -36.0, 16.0, 24.6));
const LEDGE = vec4<f32>(-70.0, -36.5, 35.6, 41.5);
const ALLEY_SHADE = vec4<f32>(-97.0, -63.5, 41.5, 48.5);
const ALLEY_TOP = 26.5;
const ALLEY_DARK = 0.22;
const ALLEY_SOFT = 2.5;
const HOLE_HALF = 3.0;
const HOLE_AFTER = 0.8;
const HOLE_RISE = 2.2;
const HOLE_DEEP = 12.0;
const HOLE_TALL = 15.0;
const HOLE_WRITHE = 1.1;
const HOLES = array<vec2<f32>, 8>(vec2<f32>(288.0, -9.0), vec2<f32>(282.0, 6.0), vec2<f32>(252.0, -6.0), vec2<f32>(147.0, 6.0), vec2<f32>(126.0, -6.0), vec2<f32>(108.0, 6.0), vec2<f32>(96.0, -6.0), vec2<f32>(72.0, -6.0));

/** How much light is left at `p` in the chase's alley (1 outside it; `ALLEY_DARK` deep in it). */
fn alleyShade(p: vec3<f32>) -> f32 {
    let at = streetAt(p);
    let box = ALLEY_SHADE;
    let inside = min(min(at.y - box.x, box.y - at.y), min(at.x - box.z, box.w - at.x));
    let deep = smoothstep(0.0, ALLEY_SOFT, inside) * smoothstep(0.0, ALLEY_SOFT, ALLEY_TOP - p.y);
    return mix(1.0, ALLEY_DARK, deep);
}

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
    /** How hard it is glitching, for its colour. */
    glitch: f32,
    /** How far it has let go (0 to 1): it sways no more. */
    loose: f32,
    /** The shutter's: how far its strip has tipped back (radians), and been drawn to the great mouth (0 to 1). */
    tip: f32,
    pull: f32,
    /** Sucked into the quarter's pit: how far drawn in and wound round its middle (0 to 1). */
    suck: f32,
};

struct Glitch {
    shift: vec3<f32>,
    scale: f32,
};

/**
 * A cube trying to hold its form as it is overrun, `k` of the way (0 to 1) to gone: on a stutter
 * of its own (`GLITCH_RATE` jolts a second) it is thrown out of place by whole steps, more often
 * and further as it goes; it blinks out more and more; and at the end it shrinks away in steps.
 */
fn glitchOf(k: f32, h: f32, time: f32) -> Glitch {
    var g: Glitch;
    g.shift = vec3<f32>(0.0);
    g.scale = 1.0;
    if (k <= 0.0) {
        return g;
    }
    let c = clamp(k, 0.0, 1.0);
    let beat = floor(time * GLITCH_RATE + h * 7.0);
    let r = vec3<f32>(
        hash2(vec2<f32>(beat, h * 31.7)),
        hash2(vec2<f32>(beat + 3.1, h * 17.3)),
        hash2(vec2<f32>(beat + 7.7, h * 5.1))
    ) - vec3<f32>(0.5);
    // most jolts it holds, a little off; more and more it is thrown clear out of place
    let thrown = step(1.0 - c * 0.85, hash2(vec2<f32>(beat * 1.7, h * 91.3)));
    let reach = GLITCH_REACH * mix(0.15, 1.0, c) * mix(0.25, 1.0, thrown);
    g.shift = round(r * 2.0 * reach / GLITCH_STEP) * GLITCH_STEP;
    // blinking out, more as it goes; then shrinking away a step at a time
    let blink = step(c * c * 0.7, hash2(vec2<f32>(beat * 2.3 + 1.0, h * 57.1)));
    g.scale = (1.0 - floor(smoothstep(0.5, 1.0, c) * 4.0) / 4.0) * mix(1.0, blink, step(0.2, c));
    return g;
}

/** Blinking out in place, `k` of the way (0 to 1) to gone: on a stutter of its own. */
fn blinkOf(k: f32, h: f32, time: f32) -> f32 {
    let c = clamp(k, 0.0, 1.0);
    let beat = floor(time * GLITCH_RATE + h * 7.0);
    return step(c * c * 0.7, hash2(vec2<f32>(beat * 2.3 + 1.0, h * 57.1)));
}

/** `a` dissolving where it stands, `k` of the way to gone: blinking, then shrinking in steps. */
fn dissolved(a: Alive, k: f32, h: f32, time: f32) -> Alive {
    var out = a;
    let c = clamp(k, 0.0, 1.0);
    out.scale *= (1.0 - floor(smoothstep(0.5, 1.0, c) * 4.0) / 4.0) * mix(1.0, blinkOf(c, h, time), step(0.2, c));
    out.glitch = max(out.glitch, c);
    return out;
}

/**
 * `a` collapsing, `t` seconds after its slab was reached: it flickers where it stands, then drops
 * straight down under its own weight and is lost in the dark. `h` is its own number (for the
 * flicker only: when it lets go is its slab's and its height's alone).
 */
fn collapsed(a: Alive, t: f32, h: f32, time: f32) -> Alive {
    var out = a;
    if (t <= 0.0) {
        return out;
    }
    let fallen = t - FALL_WARN;
    if (fallen <= 0.0) {
        let k = t / FALL_WARN;
        out.scale *= mix(1.0, blinkOf(k * 0.6, h, time), step(0.3, k));
        out.glitch = max(out.glitch, k);
        return out;
    }
    // yanked down hard, tumbling as it goes
    out.drop += FALL_YANK * fallen + 0.5 * FALL_G * fallen * fallen;
    out.tip = max(out.tip, fallen * (2.0 + h * 5.0));
    out.scale *= 1.0 - smoothstep(FALL_GONE * 0.55, FALL_GONE, fallen);
    out.glitch = max(out.glitch, 0.6 - smoothstep(0.0, 0.8, fallen) * 0.4);
    out.loose = clamp(fallen * 4.0, 0.0, 1.0);
    return out;
}

/** The middle of the slab `v` is in: what a slab does, all of it does together. */
fn slabOf(v: f32) -> f32 {
    return (floor(v / FALL_SLAB) + 0.5) * FALL_SLAB;
}

/** Seconds after its stretch or the shutter begins to go that a cube at `y` in `slab` lets go. */
fn slabDelay(slab: vec2<f32>, y: f32) -> f32 {
    return hash2(slab) * FALL_JITTER + max(y - FLOOR_Y, 0.0) * FALL_RISE;
}

/** Seconds since the hole `i` in the road opened (under 0: not yet). */
fn holeFor(i: u32) -> f32 {
    let alive = shaderUniforms.marks.z;
    if (alive < 0.0) {
        return -1.0;
    }
    return alive - max(ALIVE_FROM - HOLES[i].x, 0.0) / ALIVE_SPEED - HOLE_AFTER;
}

/** Where `s` along the street and `u` across it is in the world, at height `y`. */
fn streetPlace(s: f32, u: f32, y: f32) -> vec3<f32> {
    let line = shaderUniforms.streetLine;
    let xz = line.xy + line.zw * s + vec2<f32>(-line.w, line.z) * u;
    return vec3<f32>(xz.x, y, xz.y);
}

/**
 * The shutter's slats, `t` seconds after it gave way: strip by strip from the bottom they tear
 * off, tip back, and fall all the way down into the great mouth.
 */
fn shutterOf(a: Alive, y: f32, t: f32, h: f32, time: f32) -> Alive {
    var out = a;
    // no jitter: the strips go before anything over them in their column
    let since = t - max(y - FLOOR_Y, 0.0) * FALL_RISE;
    if (since <= FALL_WARN) {
        return collapsed(out, since, h, time);
    }
    let fallen = since - FALL_WARN;
    out.drop += min(0.5 * FALL_G * fallen * fallen, y - MOUTH_Y);
    out.tip = fallen * 1.1;
    out.pull = smoothstep(0.5, SHUTTER_GONE, fallen);
    out.scale *= 1.0 - smoothstep(SHUTTER_GONE * 0.85, SHUTTER_GONE, fallen);
    out.glitch = max(out.glitch, 0.55);
    out.loose = 1.0;
    return out;
}

/** Whether a cube at `at` (along, across), `y` up, goes into the quarter's pit (`inPit` in `alive.ts`). */
fn inPit(at: vec2<f32>, y: f32) -> bool {
    if (at.y <= PIT_U0 || at.y >= PIT_U1 || at.x <= PIT_S0 || at.x >= PIT_S1 || y >= PIT_HIGH) {
        return false;
    }
    // the viaduct and its arches: the train takes those
    if (abs(at.x - RAIL_S) < SPAN_HALF + 0.1 && y > FLOOR_Y) {
        return false;
    }
    for (var i = 0; i < 5; i++) {
        let k = KEPT[i];
        if (at.y > k.x && at.y < k.y && at.x > k.z && at.x < k.w) {
            return false;
        }
    }
    return true;
}

/** Whether `at` (along, across) is on the ledge along the arches, which goes last. */
fn onLedge(at: vec2<f32>) -> bool {
    return at.y > LEDGE.x && at.y < LEDGE.y && at.x > LEDGE.z && at.x < LEDGE.w;
}

/**
 * `a` sucked into the pit, `t` seconds after it let go: it flickers where it stands, then is
 * yanked down hard, drawn in and wound round the pit's middle, tumbling, and is gone.
 */
fn sucked(a: Alive, t: f32, h: f32, time: f32) -> Alive {
    var out = a;
    if (t <= 0.0) {
        return out;
    }
    if (t <= PIT_WARN) {
        let k = t / PIT_WARN;
        out.scale *= blinkOf(k * 0.8, h, time);
        out.glitch = max(out.glitch, k);
        return out;
    }
    let k = t - PIT_WARN;
    out.drop += PIT_YANK * k + 0.5 * PIT_G * k * k;
    out.suck = clamp(k / PIT_GONE, 0.0, 1.0);
    out.tip = k * (4.0 + h * 8.0);
    out.scale *= 1.0 - smoothstep(PIT_GONE * 0.45, PIT_GONE, k);
    out.glitch = max(out.glitch, 0.85);
    out.loose = 1.0;
    return out;
}

/** How a cube resting at `rest` has moved by now: heaving, dissolving, or fallen. */
fn aliveOf(rest: vec3<f32>, seed: f32, exempt: bool, time: f32) -> Alive {
    var out: Alive;
    out.lift = 0.0;
    out.drop = 0.0;
    out.scale = 1.0;
    out.glitch = 0.0;
    out.loose = 0.0;
    out.tip = 0.0;
    out.pull = 0.0;
    out.suck = 0.0;
    if (exempt) {
        return out;
    }
    let at = streetAt(rest);
    let inside = abs(at.y) < STREET_HALF - 0.1;
    let ground = inside && rest.y < ALIVE_LOW;
    let h = cubeHash(rest);
    let alive = aliveFor(rest);
    if (alive > 0.0) {
        let k = clamp(alive / ALIVE_RAMP, 0.0, 1.0);
        // as the change sweeps through, everything flickers once, fighting it
        let front = (1.0 - abs(k * 2.0 - 1.0)) * 0.35;
        out = dissolved(out, front, h, time);
        if (ground) {
            // the ground heaves like a sea, but in steps, as if each cube were holding on
            let swell = k * ALIVE_HEAVE * (sin(at.x * 0.35 - time * 1.7 + at.y * 0.15) + 0.6 * sin(at.y * 0.45 + at.x * 0.12 + time * 1.1));
            out.lift = round(swell / GLITCH_STEP) * GLITCH_STEP;
        } else if (fateOf(seed) < 0.4 && h < ALIVE_LOOSE) {
            // a decaying building: cube by cube, each glitches and goes, where it stands
            let loose = (alive - 1.0 - h / ALIVE_LOOSE * ALIVE_DECAY) / DISSOLVE;
            if (loose > 0.0) {
                out = dissolved(out, loose, h, time);
            }
        }
    }
    let slab = vec2<f32>(slabOf(at.x), slabOf(at.y));
    // behind you, the street falls away a stretch at a time, from its far end toward you: the
    // first as the city wakes (on its clock), the rest as you leave them. The buildings beside
    // it come down with it, but never those a way runs behind or through
    let beside = abs(slab.y) < COLLAPSE_OUT && (slab.y > 0.0 || slab.x >= COLLAPSE_LEFT);
    if (abs(slab.y) < STREET_HALF - 0.1 || beside) {
        let fall = shaderUniforms.fall;
        let feet = FALL_FOOT;
        let tops = FALL_TOP;
        var clock = -1.0;
        var top = 0.0;
        if (slab.x >= FIRST_FOOT && slab.x < FIRST_TOP) {
            clock = shaderUniforms.marks.z;
            top = FIRST_TOP;
        }
        for (var i = 0; i < 4; i++) {
            if (slab.x >= feet[i] && slab.x < tops[i]) {
                clock = fall[i];
                top = tops[i];
            }
        }
        if (clock >= 0.0) {
            out = collapsed(out, clock - (top - slab.x) / FALL_SPEED - slabDelay(slab, rest.y), h, time);
        }
    }
    // holes open in the road as the city wakes under it
    if (rest.y < FLOOR_Y + 2.0) {
        for (var i = 0u; i < 8u; i++) {
            if (abs(slab.x - HOLES[i].x) < HOLE_HALF && abs(slab.y - HOLES[i].y) < HOLE_HALF) {
                let open = holeFor(i);
                if (open >= 0.0) {
                    out = collapsed(out, open - slabDelay(slab, rest.y), h, time);
                }
            }
        }
    }
    // the arches behind the street give way under the train, from the tunnel's mouth outward,
    // fast: gone before the car comes down through where they stood
    let span = shaderUniforms.wreck.x;
    if (span >= 0.0 && abs(at.x - RAIL_S) < SPAN_HALF + 0.1 && at.y > SPAN_U0 && at.y < SPAN_U1) {
        let gone = (span - (SPAN_U1 - at.y) / SPAN_SPEED - h * 0.1) / SPAN_GONE;
        if (gone > 0.0) {
            out = dissolved(out, gone, h, time);
        }
    }
    // up on the roofs, the quarter below is sucked down into a pit, from its middle outward; the
    // ledge along the arches that the ways down run on goes once you have left it
    let pit = shaderUniforms.pit;
    if (pit.x >= 0.0 && inPit(at, rest.y)) {
        let ledge = onLedge(at);
        let since = select(pit.x - length(at - vec2<f32>(PIT_S, PIT_U)) / PIT_SPEED, pit.y - (at.y - LEDGE.x) / PIT_SPEED, ledge);
        if (!ledge || pit.y >= 0.0) {
            out = sucked(out, since - hash2(slab) * PIT_JITTER - max(rest.y - FLOOR_Y, 0.0) * PIT_RISE, h, time);
        }
    }
    // past the shutter: the building gives way, and the city beyond sinks into the chasm
    let shutter = shaderUniforms.marks.w;
    if (shutter >= 0.0 && slab.x < CLIFF_NEAR && slab.x > CLIFF_FAR && abs(slab.y) < CLIFF_HALF) {
        let slat = at.x > SHUTTER_S0 && at.x < SHUTTER_S1 && abs(at.y) < SHUTTER_HALF && rest.y < FLOOR_Y + SHUTTER_HIGH;
        // the floor of the alley behind it: beyond its edge from the far end in, then from the edge back
        let breach = rest.y < FLOOR_Y + BREACH_FLOOR && at.x < BREACH_S0 && at.x > BREACH_END && abs(at.y) < BREACH_HALF + 0.1;
        let gone = shutter - SHUTTER_CAP;
        if (breach) {
            let first = BREACH_DROP + (at.x - BREACH_END) / BREACH_FAR;
            let second = BREACH_LAST + (at.x - BREACH_EDGE) / BREACH_NEAR;
            out = collapsed(out, gone - select(second, first, at.x < BREACH_EDGE), h, time);
        } else if (slat) {
            out = shutterOf(out, rest.y, shutter - SHUTTER_HOLD, h, time);
        } else if (slab.x > CLIFF_BACK) {
            // the building waits for the shutter to be gone, then follows it down
            out = collapsed(out, shutter - SHUTTER_HOLD - SHUTTER_AFTER - slabDelay(slab, rest.y), h, time);
        } else {
            // the city beyond sinks, each building whole, gathering speed
            let sunk = clamp((shutter - CLIFF_AT - fract(seed * 13.7) * 1.5) / CLIFF_SINK, 0.0, 1.0);
            out.drop += mix(CLIFF_SHALLOW, CLIFF_DEEP, fract(seed * 7.3)) * sunk * sunk;
            out.glitch = max(out.glitch, sunk * (1.0 - sunk) * 0.6);
            // and is swallowed
            out.scale *= 1.0 - smoothstep(0.7, 1.0, sunk);
            out.loose = step(0.001, sunk);
        }
    }
    return out;
}
