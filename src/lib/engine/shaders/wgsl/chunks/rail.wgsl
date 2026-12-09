// The curve of the elevated line (`visit/street/line.ts`, whose numbers these are), which the
// train is carried round as it runs. Needs `streetAt` (`alive`) and `streetLine`.
const BEND_FROM = 250.0;
const BEND_LONG = 1100.0;
const BEND_OUT = 100.0;

/** How far the line stands off its straight run at `u`, and which way it heads there. */
fn bendAt(u: f32) -> vec2<f32> {
    let t = (u - BEND_FROM) / BEND_LONG;
    if (t <= 0.0 || t >= 1.0) {
        return vec2<f32>(0.0);
    }
    let a = 3.14159265 * t;
    let rise = sin(a);
    return vec2<f32>(BEND_OUT * rise * rise, atan(BEND_OUT * 3.14159265 / BEND_LONG * sin(2.0 * a)));
}

/** A direction in the world turned to run with the line where it heads `heading`. */
fn turnedBy(v: vec3<f32>, heading: f32) -> vec3<f32> {
    let line = shaderUniforms.streetLine;
    let along = vec2<f32>(line.z, line.w);
    let across = vec2<f32>(-line.w, line.z);
    let u = dot(v.xz, across);
    let s = dot(v.xz, along);
    let c = cos(heading);
    let n = sin(heading);
    let p = across * (u * c - s * n) + along * (u * n + s * c);
    return vec3<f32>(p.x, v.y, p.y);
}

/** A point beside the straight line (its `u` already where it has got to), carried round the curve. */
fn onLine(p: vec3<f32>, u: f32) -> vec3<f32> {
    let line = shaderUniforms.streetLine;
    let bend = bendAt(u);
    let d = streetAt(p).x - RAIL_S;
    let s = RAIL_S + bend.x + d * cos(bend.y);
    let across = u - d * sin(bend.y);
    let xz = line.xy + vec2<f32>(line.z, line.w) * s + vec2<f32>(-line.w, line.z) * across;
    return vec3<f32>(xz.x, p.y, xz.y);
}

// How the train comes together round you (`TRAIN_BUILD` in `visit/street/train.ts`): from your
// feet along the cars, floor first, each part climbing after.
const TRAIN_HOLD = 0.6;
const TRAIN_SPREAD = 50.0;
const TRAIN_CLIMB = 14.0;
const SEAT_U = 9.25;
const TRAIN_DECK = 17.25;

/** A cube of the train as laid at `p`, `built` seconds into the arrival's build. */
fn trainBuiltOf(p: vec3<f32>, built: f32) -> Built {
    if (built > 1000.0) {
        return Built(1.0, 0.0);
    }
    let at = TRAIN_HOLD + abs(streetAt(p).y - SEAT_U) / TRAIN_SPREAD + max(p.y - TRAIN_DECK, 0.0) / TRAIN_CLIMB;
    return comeIn(built - at);
}
