#include<voxel-varyings>

// A cabinet's screen (`visit/arcade/screens.ts`): a 28 by 30 grid of chunky pixels on an old
// curved tube, scanlines and all. Each live cabinet runs its own attract loop; `played` counts
// the seconds since someone played it, and for a while it runs its demo instead. Its words are
// drawn in a 3 by 5 pixel font. Lit pixels go over 1, so the bloom makes them glow.

const SCREEN_W: f32 = 28.0;
const SCREEN_H: f32 = 30.0;
/** Seconds a demo runs before the cabinet goes back to its attract loop. */
const DEMO_LENGTH: f32 = 9.0;
/** How long the eye shows, once: a frame or so. */
const EYE_FRAME: f32 = 0.05;

fn screenGlyph(c: u32) -> u32 {
    switch c {
        case 0u: { return 31599u; }
        case 1u: { return 11415u; }
        case 2u: { return 29671u; }
        case 3u: { return 29647u; }
        case 4u: { return 23497u; }
        case 5u: { return 31183u; }
        case 6u: { return 31215u; }
        case 7u: { return 29257u; }
        case 8u: { return 31727u; }
        case 9u: { return 31695u; }
        case 10u: { return 11245u; }
        case 12u: { return 31015u; }
        case 13u: { return 27502u; }
        case 14u: { return 31207u; }
        case 15u: { return 31204u; }
        case 16u: { return 31087u; }
        case 18u: { return 29847u; }
        case 20u: { return 23469u; }
        case 21u: { return 18727u; }
        case 22u: { return 24429u; }
        case 23u: { return 27501u; }
        case 24u: { return 11114u; }
        case 25u: { return 31716u; }
        case 26u: { return 11131u; }
        case 27u: { return 27565u; }
        case 29u: { return 29842u; }
        case 30u: { return 23407u; }
        case 34u: { return 23186u; }
        default: { return 0u; }
    }
}

/** Whether a character's pixel `q` (0..2 across, 0..4 down) is lit. */
fn screenCharLit(c: u32, q: vec2<i32>) -> bool {
    let bit = 14 - (q.y * 3 + q.x);
    return ((screenGlyph(c) >> u32(bit)) & 1u) == 1u;
}

/** Whether pixel `p` falls on a lit pixel of `n` characters of `s` written from `at`. */
fn screenText(p: vec2<i32>, at: vec2<i32>, s: array<u32, 6>, n: i32) -> bool {
    let q = p - at;
    if (q.y < 0 || q.y > 4 || q.x < 0 || q.x >= n * 4) { return false; }
    let column = q.x % 4;
    if (column == 3) { return false; }
    var chars = s;
    return screenCharLit(chars[q.x / 4], vec2<i32>(column, q.y));
}

/** Whether pixel `p` falls on `value` written in `digits` digits from `at`. */
fn screenNumber(p: vec2<i32>, at: vec2<i32>, value: u32, digits: i32) -> bool {
    let q = p - at;
    if (q.y < 0 || q.y > 4 || q.x < 0 || q.x >= digits * 4) { return false; }
    let column = q.x % 4;
    if (column == 3) { return false; }
    let place = digits - 1 - q.x / 4;
    var v = value;
    for (var i = 0; i < place; i++) { v = v / 10u; }
    return screenCharLit(v % 10u, vec2<i32>(column, q.y));
}

/** An M five pixels wide: three are too few to tell it from an N. */
fn screenWideM(p: vec2<i32>, at: vec2<i32>) -> bool {
    let q = p - at;
    if (q.y < 0 || q.y > 4 || q.x < 0 || q.x > 4) { return false; }
    let rows = array<u32, 5>(17u, 27u, 21u, 17u, 17u);
    return ((rows[q.y] >> u32(4 - q.x)) & 1u) == 1u;
}

/**
 * QUORUM's third lamp while nobody plays: on and off in Morse units, a unit a fifth of a
 * second, `QUORUM_BLINK_UNITS` long with the pause before it starts again (two masks, low bits
 * first; `visit/arcade/hidden.ts` holds what they say, and a test reads them back).
 */
const QUORUM_BLINK_LOW: u32 = 122779077u;
const QUORUM_BLINK_HIGH: u32 = 0u;
const QUORUM_BLINK_UNITS: i32 = 34;

fn quorumBlink(t: f32) -> bool {
    let unit = i32(floor(t * 5.0)) % QUORUM_BLINK_UNITS;
    if (unit < 32) { return ((QUORUM_BLINK_LOW >> u32(unit)) & 1u) == 1u; }
    return ((QUORUM_BLINK_HIGH >> u32(unit - 32)) & 1u) == 1u;
}

/** An eye, for a frame: a ring round a dot, filling the screen. */
fn screenEyeLit(p: vec2<i32>) -> vec3<f32> {
    let d = length(vec2<f32>(p) + 0.5 - vec2<f32>(14.0, 15.0));
    let lid = abs(f32(p.y) + 0.5 - 15.0) < 9.0 - abs(f32(p.x) + 0.5 - 14.0) * 0.55;
    if (d < 2.5) { return vec3<f32>(0.02); }
    if (d < 6.0) { return vec3<f32>(2.4, 2.2, 2.0); }
    if (lid) { return vec3<f32>(0.6, 0.65, 0.7); }
    return vec3<f32>(0.0);
}

fn screenHash(x: f32) -> f32 {
    return fract(sin(x * 127.1 + 11.3) * 43758.5453);
}

/** A filled square of side `size` with its corner at `at`. */
fn screenBlock(p: vec2<i32>, at: vec2<f32>, size: f32) -> bool {
    let q = vec2<f32>(p) - floor(at);
    return q.x >= 0.0 && q.y >= 0.0 && q.x < size && q.y < size;
}

/**
 * PACKET RUN's lag spikes on the wires: taken together, from above, they outline an eye (a lid
 * over the top wire, its corners on the middle two, a pupil, a lid under the bottom wire). In
 * the demo they slide along with the run.
 */
fn packetSpike(lane: i32, x: i32, t: f32, demo: f32) -> bool {
    let shift = select(0, i32(floor(demo * 3.0)), demo >= 0.0);
    let dx = ((x + shift) % 28 + 28) % 28 - 14;
    if (lane == 0 || lane == 3) { return dx >= -3 && dx <= 2; }
    return dx == -7 || dx == 6 || (lane == 2 && (dx == -1 || dx == 0));
}

/** PACKET RUN: packets race along wires; in the demo, yours weaves between them. */
fn packetRun(p: vec2<i32>, t: f32, demo: f32) -> vec3<f32> {
    let hot = vec3<f32>(2.2, 0.55, 0.25);
    let cool = vec3<f32>(0.3, 1.6, 2.2);
    let gold = vec3<f32>(2.4, 2.0, 0.4);
    if (demo >= 0.0) {
        if (screenNumber(p, vec2<i32>(4, 1), u32(demo * 137.0) + 1200u, 5)) { return gold; }
    } else if (fract(t / 6.0) < 0.5) {
        if (screenText(p, vec2<i32>(2, 1), array<u32, 6>(25u, 10u, 12u, 20u, 14u, 29u), 6)) { return hot; }
        if (screenText(p, vec2<i32>(8, 7), array<u32, 6>(27u, 30u, 23u, 36u, 36u, 36u), 3)) { return hot; }
    } else if (fract(t * 1.5) < 0.65) {
        if (screenText(p, vec2<i32>(6, 1), array<u32, 6>(15u, 27u, 14u, 14u, 36u, 36u), 4)) { return cool; }
        if (screenText(p, vec2<i32>(6, 7), array<u32, 6>(25u, 21u, 10u, 34u, 36u, 36u), 4)) { return cool; }
    }
    // four wires, the packets on them racing left at their own speeds
    for (var lane = 0; lane < 4; lane++) {
        let y = 14 + lane * 4;
        let speed = 6.0 + f32(lane) * 3.5 + select(0.0, 4.0, demo >= 0.0);
        for (var j = 0; j < 2; j++) {
            let x = 30.0 - fract(t * speed / 32.0 + screenHash(f32(lane * 7 + j)) + f32(j) * 0.5) * 34.0;
            if (screenBlock(p, vec2<f32>(x, f32(y) - 0.5), 2.0)) { return cool; }
        }
        if (p.y == y + 1) {
            if (packetSpike(lane, p.x, t, demo)) { return hot * 0.8; }
            return vec3<f32>(0.05, 0.18, 0.3);
        }
    }
    // yours, weaving from wire to wire; at the end it is hit, on purpose, and blinks out
    if (demo >= 0.0) {
        let lane = floor(1.5 + 1.5 * sin(min(demo, 7.0) * 1.7) + 0.5 * sin(min(demo, 7.0) * 4.3));
        let hit = demo > 7.0;
        if (screenBlock(p, vec2<f32>(5.0, 13.5 + clamp(lane, 0.0, 3.0) * 4.0), 2.0) && (!hit || fract(demo * 4.0) < 0.5)) {
            return select(gold, hot, hit);
        }
    }
    return vec3<f32>(0.0);
}

/** QUORUM: three lamps that must agree before the gate opens; the demo shows it happen. */
fn quorum(p: vec2<i32>, t: f32, demo: f32) -> vec3<f32> {
    let green = vec3<f32>(0.35, 2.3, 0.6);
    let red = vec3<f32>(2.2, 0.3, 0.25);
    let dim = vec3<f32>(0.08, 0.2, 0.1);
    // the attract loop: two light, the third holds out, and over again
    let cycle = select(fract(t / 6.0) * 6.0, demo, demo >= 0.0);
    let agreed = demo >= 0.0 && demo > 4.5;
    if (agreed && demo > 6.0) {
        if (fract(demo * 1.5) < 0.7 && screenText(p, vec2<i32>(2, 1), array<u32, 6>(10u, 16u, 27u, 14u, 14u, 13u), 6)) { return green; }
    } else if ((screenText(p, vec2<i32>(2, 1), array<u32, 6>(26u, 30u, 24u, 27u, 30u, 36u), 5) || screenWideM(p, vec2<i32>(22, 1)))) {
        return green;
    }
    for (var i = 0; i < 3; i++) {
        let centre = vec2<f32>(5.0 + f32(i) * 9.0, 11.0);
        let d = length(vec2<f32>(p) + 0.5 - centre);
        if (d < 3.2) {
            let on = cycle > 0.6 + f32(i) * 0.6;
            if (i < 2) { return select(dim, green, on); }
            // the third: red and blinking until it agrees (only ever in the demo)
            if (demo >= 0.0 && demo > 3.0) { return green; }
            return select(dim, red, on && quorumBlink(t));
        }
    }
    // the gate: bars that rise away once all three agree
    let open = select(0.0, clamp((demo - 4.5) / 1.5, 0.0, 1.0), demo >= 0.0) * 11.0;
    if (p.y >= 18 && p.y <= 28 && p.x >= 2 && p.x <= 25 && p.x % 3 == 0 && f32(p.y) >= 18.0 + open) {
        return select(vec3<f32>(0.9, 0.25, 0.2), green * 0.6, agreed);
    }
    if (p.y == 29) { return dim; }
    return vec3<f32>(0.0);
}

/** RAINLINE: rain falls, and a little catcher runs to meet it. */
fn rainline(p: vec2<i32>, t: f32, demo: f32) -> vec3<f32> {
    let blue = vec3<f32>(0.4, 1.2, 2.4);
    let white = vec3<f32>(2.0, 2.2, 2.4);
    let playing = demo >= 0.0;
    if (playing) {
        if (screenNumber(p, vec2<i32>(8, 1), u32(demo * 3.0), 3)) { return white; }
    } else if (fract(t / 16.0) >= 0.5) {
        // the high score table: three names, a letter each
        let row = (p.y - 6) / 7;
        if (p.y >= 6 && row < 3 && (p.y - 6) % 7 < 5) {
            let y = 6 + row * 7;
            let names = array<u32, 3>(18u, 12u, 30u);
            let scores = array<u32, 3>(9999u, 8812u, 7703u);
            var n = names;
            var sc = scores;
            let first = array<u32, 6>(n[row], 36u, 36u, 36u, 36u, 36u);
            if (screenNumber(p, vec2<i32>(1, y), u32(row + 1), 1)) { return white; }
            if (screenText(p, vec2<i32>(7, y), first, 1)) { return blue; }
            if (screenNumber(p, vec2<i32>(12, y), sc[row], 4)) { return white; }
        }
        return vec3<f32>(0.0);
    } else {
        if (screenText(p, vec2<i32>(6, 1), array<u32, 6>(27u, 10u, 18u, 23u, 36u, 36u), 4)) { return blue; }
        if (screenText(p, vec2<i32>(6, 7), array<u32, 6>(21u, 18u, 23u, 14u, 36u, 36u), 4)) { return blue; }
    }
    // a drop in every other column, falling at its own pace from behind the title
    if (p.x % 2 == 0) {
        let column = f32(p.x);
        let pace = 0.25 + screenHash(column) * 0.3 + select(0.0, 0.2, playing);
        let y = 8.0 + fract(t * pace + screenHash(column + 3.1)) * 20.0;
        let q = f32(p.y) - floor(y);
        if (q >= 0.0 && q < 2.0 && p.y >= 12) { return blue * (0.6 + 0.4 * q); }
    }
    // the catcher, running under the rain
    let catcher = 11.5 + sin(t * select(0.9, 2.3, playing)) * 9.0;
    if (p.y == 27 && abs(f32(p.x) - catcher) < 2.5) { return white; }
    if (p.y == 29) { return blue * 0.25; }
    return vec3<f32>(0.0);
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    // the glass bulges: bend the picture toward the corners, and darken outside it
    let uv = input.vLocalPos.xy + 0.5;
    var c = uv * 2.0 - 1.0;
    c = c * (1.0 + 0.06 * dot(c.yx, c.yx));
    let inside = all(abs(c) < vec2<f32>(1.0));
    let bent = c * 0.5 + 0.5;
    let grid = vec2<f32>(bent.x * SCREEN_W, (1.0 - bent.y) * SCREEN_H);
    let p = vec2<i32>(floor(grid));
    let t = shaderUniforms.time;
    let played = shaderUniforms.screenPlayed;
    let demo = select(-1.0, played, played >= 0.0 && played < DEMO_LENGTH);
    let game = i32(shaderUniforms.screenGame + 0.5);
    var lit = vec3<f32>(0.0);
    let eye = shaderUniforms.screenEye;
    if (game == 0 && eye >= 0.0 && eye < EYE_FRAME) { lit = screenEyeLit(p); }
    else if (game == 0) { lit = packetRun(p, t, demo); }
    else if (game == 1) { lit = quorum(p, t, demo); }
    else { lit = rainline(p, t, demo); }
    // each pixel a soft square with a dark seam, every row a scanline
    let cell = fract(grid);
    let square = smoothstep(0.0, 0.15, cell.x) * smoothstep(1.0, 0.85, cell.x) * smoothstep(0.0, 0.2, cell.y) * smoothstep(1.0, 0.8, cell.y);
    let scan = 0.8 + 0.2 * sin(grid.y * 6.2831);
    let edge = 1.0 - smoothstep(0.75, 1.0, max(abs(c.x), abs(c.y)));
    // the tube's own faint glow, and a slow roll of light down it
    let roll = 0.04 * smoothstep(0.9, 1.0, fract(uv.y + t * 0.15));
    var col = (lit * square * scan + vec3<f32>(0.02, 0.025, 0.04) + roll) * edge;
    if (!inside) { col = vec3<f32>(0.004); }
    let seen = exp(-abs(input.vFogDistance) * scene.vFogInfos.w);
    col = mix(scene.vFogColor.rgb, col, seen);
    return vec4<f32>(col, 1.0);
}
