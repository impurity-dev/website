#include<lattice-varyings>
#include<voxel>
#include<chaos>
#include<build>
#include<turn>
#include<alive>
#include<rail>
#include<ahead>

const TEAR_RATE = 2.0;
const TEAR_CHANCE = 0.4;
const TEAR_LONG = 0.22;
const TEAR_BANDS = 11.0;
const TEAR_SHIFT = 0.09;

// which part of `sighting` a figure's cube answers to, by its seed (`SIGHTING` in `engine/voxels/town.ts`)
const SIGHT_FIRST: f32 = 0.125;
const SIGHT_FAR: f32 = 0.25;
const SIGHT_NEAR: f32 = 0.375;

/** How high (world `y`) things start to sway, and where they sway fully: the wards' floors stand at 5.6. */
const SWAY_FROM = 14.0;
const SWAY_FULL = 40.0;

/**
 * How far aside the picture is thrown where `centre` is drawn: in bursts, whole bands of the
 * screen at once, each cube moving with its band (so nothing is moved through anything).
 */
fn tornBy(centre: vec3<f32>, time: f32) -> f32 {
    let slot = time * TEAR_RATE;
    let beat = floor(slot);
    // torn more often the harder it tears (`tear`: 0 not; 1 as the city breaks; more as your signal goes)
    if (shaderUniforms.tear <= 0.0 || shaderUniforms.marks.z < 0.0 || fract(slot) > TEAR_LONG || hash2(vec2<f32>(beat, 3.7)) > TEAR_CHANCE * shaderUniforms.tear) {
        return 0.0;
    }
    let clip = shaderSystem.viewProjection * vec4<f32>(centre, 1.0);
    let band = floor(clip.y / max(clip.w, 0.001) * TEAR_BANDS);
    let r = hash2(vec2<f32>(band, beat * 1.9));
    return select(0.0, (hash2(vec2<f32>(band * 3.1, beat)) - 0.5) * TEAR_SHIFT, r > 0.6);
}

/** `v` turned in the upright plane along `across` by the angle whose cosine and sine are `turn`. */
fn tipped(v: vec3<f32>, across: vec3<f32>, turn: vec2<f32>) -> vec3<f32> {
    let side = dot(v, across);
    let rest = v - across * side - vec3<f32>(0.0, v.y, 0.0);
    return rest + across * (side * turn.x - v.y * turn.y) + vec3<f32>(0.0, side * turn.y + v.y * turn.x, 0.0);
}

/** Where what the city throws is built, under the street's start, out of sight (`HURL_REF` in `visit/street/fall.ts`). */
const HURL_Y = -19.5;

/** The seed of the patch of the front car's roof that gives way under you (`BREAK_SEED` in `visit/street/train.ts`). */
const BREAK_SEED = 0.97;

// the Watcher's mouths (`visit/street/mouth.ts`, whose numbers these are): each `u, y, s` and
// radius, and the way it faces on the street's grid
const MOUTHS = array<vec4<f32>, 8>(
    vec4<f32>(0.0, -300.0, -105.0, 125.0),
    vec4<f32>(0.0, 22.0, 286.0, 5.0),
    vec4<f32>(-3.0, 23.0, 60.0, 5.5),
    vec4<f32>(-12.0, 16.0, 41.0, 5.0),
    vec4<f32>(-96.0, 45.0, 81.0, 7.5),
    vec4<f32>(-67.0, 55.0, 46.0, 6.5),
    vec4<f32>(-41.0, 48.0, 30.0, 7.0),
    vec4<f32>(-1.0, 34.0, -7.0, 6.5)
);
const FACING = array<vec3<f32>, 8>(
    vec3<f32>(0.0, 1.0, 0.0),
    vec3<f32>(0.0, -0.4, -0.9),
    vec3<f32>(-0.1, -0.6, 0.8),
    vec3<f32>(0.4, -0.3, 0.9),
    vec3<f32>(0.0, -0.7, -0.7),
    vec3<f32>(-0.9, -0.3, 0.4),
    vec3<f32>(-0.9, -0.3, 0.2),
    vec3<f32>(-0.3, -0.3, 0.9)
);
const MOUTH_RINGS = 3.0;
const GNASH_RATE = 0.8;
const GNASH_FROM = 0.55;
const GNASH_SHUT = 0.82;
const GNASH_PART = 0.88;
const GNASH_CLOSE = 0.2;
const GNASH_LIFT = 0.12;
const GNASH_CHOMP = 4.9;
const GNASH_CLOSING = 0.5;
const GNASH_HELD = 1.1;
const GNASH_WRITHE = 0.16;
const GNASH_GRAB = 0.14;
const BURST_OUT = 0.6;
const BURST_WIDE = 3.0;
const BURST_REACH = 6.0;
const BURST_STAGGER = 0.5;
const BURST_PULL = 0.3;
const GNASH_OPENS = 2.5;

/** The way mouth `i` faces, in the world. */
fn facingOf(i: u32) -> vec3<f32> {
    let line = shaderUniforms.streetLine;
    let f = FACING[i];
    return normalize(vec3<f32>(-line.w, 0.0, line.z) * f.x + vec3<f32>(0.0, f.y, 0.0) + vec3<f32>(line.z, 0.0, line.w) * f.z);
}

/** Where a cube of the city at `at` is shoved to by the mouth that last burst out, from in front of it. */
fn shoved(at: vec3<f32>) -> vec3<f32> {
    let i = u32(shaderUniforms.burst.x);
    if (i == 0u) {
        return at;
    }
    let mouth = MOUTHS[i];
    let n = facingOf(i);
    let p = at - streetPlace(mouth.z, mouth.x, mouth.y);
    let ahead = dot(p, n);
    let reach = mouth.w * BURST_REACH;
    if (ahead < -mouth.w * 0.6 || ahead > reach) {
        return at;
    }
    let flat = p - n * ahead;
    let far = length(flat);
    let wide = mouth.w * BURST_WIDE * (1.0 - 0.5 * max(ahead, 0.0) / reach);
    if (far >= wide) {
        return at;
    }
    let away = select(vec3<f32>(0.0, 1.0, 0.0), flat / max(far, 0.001), far > 0.1);
    // the ring goes out in a wave from its middle: each cube waits its turn, drawn in toward the
    // rim a moment first, then shoved, the roof over it buckling with it
    let wait = BURST_STAGGER * far / wide;
    let t = shaderUniforms.burst.y - wait;
    let pull = -0.18 * smoothstep(0.0, BURST_PULL, t + BURST_PULL) * (1.0 - smoothstep(0.0, BURST_PULL, t));
    let shove = smoothstep(0.0, BURST_OUT, t);
    let buckle = vec3<f32>(0.0, 1.0, 0.0) * sin(shove * 3.14159) * 0.35 * (wide - far);
    return at + away * (wide - far) * (shove + pull) + buckle;
}

/** How shut ring `ring` of a mouth is, 0 (gaping) to 1. */
fn gnashOf(time: f32, ring: f32) -> f32 {
    let k = fract(time * GNASH_RATE - ring / MOUTH_RINGS);
    return smoothstep(GNASH_FROM, GNASH_SHUT, k) * (1.0 - smoothstep(GNASH_PART, 1.0, k));
}

/** How shut the great mouth is on the shutter, `since` seconds after it gave way. */
fn chompOf(since: f32) -> f32 {
    return smoothstep(GNASH_CHOMP - GNASH_CLOSING, GNASH_CHOMP, since)
        * (1.0 - smoothstep(GNASH_CHOMP + GNASH_HELD, GNASH_CHOMP + GNASH_HELD + GNASH_CLOSING, since));
}

/** `v` turned about the unit `axis` by `angle`. */
fn spun(v: vec3<f32>, axis: vec3<f32>, angle: f32) -> vec3<f32> {
    let c = cos(angle);
    let s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

// The voxel city: cubes of any size, each of a material. Calm, nothing moves; once the world
// has turned, the buildings sway a little from the top and tentacles grow out of them.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let seed = input.world1.w;
    // 128 over: a person turning (`FOLK`), whose first `w` is how hard they glitch
    let folk = input.world2.w > 127.5;
    let kind = select(input.world2.w, input.world2.w - 128.0, folk);
    let along = select(input.world0.w, 0.0, folk);
    let fit = select(0.0, input.world0.w, folk);
    // 64 over its material: aboard the train (`ABOARD` in `engine/voxels/town.ts`)
    let aboard = kind > 63.5;
    let material = select(kind, kind - 64.0, aboard);

    // the train, the lash, what is thrown and the portal's ring move of their own: the city's
    // collapse leaves them be, as it does people
    let train = aboard || (material > 14.5 && material < 16.5) || (material > 27.5 && material < 30.5) || (material > 31.5 && material < 33.5);
    let lash = material > 26.5 && material < 27.5;
    let hurled = material > 30.5 && material < 31.5;
    let ring = material > 24.5 && material < 25.5;
    let grasp = material > 49.5 && material < 50.5;
    let maw = material > 50.5 && material < 54.5;
    // the figure of the first walk's alleys (not a person, whose yellow eyes are a look): seen as far as `sighting` says, torn as it jumps
    let figure = material > 54.5 && material < 56.5 && !folk;
    // judged where the cube rests, never where it has swayed to: its numbers are the same every frame
    let alive = aliveOf(m[3].xyz, seed, folk || lash || train || hurled || ring || grasp || maw || figure, time);

    var centre = m[3].xyz;
    let anger = streetAnger(centre);
    let tentacle = !folk && ((material > 10.5 && material < 11.5) || (material > 48.5 && material < 49.5));
    // a building that twists sways far harder than one that only stands in the change
    let twists = fateOf(seed) >= 0.7;
    // nothing you can stand on sways: a deck's cubes count as "all the way up" their own piles, and
    // a building's foot is rooted, so the sway comes in only well above the floor (tentacles are free)
    // (and a cinder is the wall's own hold on a bay: it stays where the wall is)
    let cinder = material > 20.5 && material < 21.5;
    let rooted = select(select(smoothstep(SWAY_FROM, SWAY_FULL, centre.y), 1.0, tentacle), 0.0, cinder);
    let reach = along * along * shaderUniforms.sway * anger * select(select(0.25, 1.0, twists) * swayAt(centre), 1.0, tentacle) * (1.0 - alive.loose) * rooted;
    centre.x += sin(time * 0.31 + centre.y * 0.012 + seed * 6.2831) * reach;
    centre.z += cos(time * 0.27 + centre.y * 0.010 + seed * 4.1) * reach;
    // tentacles come out as the world turns, root first, the tip last
    // (and none at all while calm: the curve is not quite nothing at the root)
    let grown = select(1.0, smoothstep(along - 0.08, along, anger * 1.1 - 0.02) * step(0.001, anger), tentacle);

    // a building's tentacle writhes along its length as well as swaying
    if (tentacle) {
        centre.y += sin(time * 1.7 - along * 11.0 + seed * 23.0) * along * (1.0 - along) * 3.0 * anger * (1.0 - alive.loose);
    }

    // the train runs along the rail (the cube's own x axis), and is nowhere between trains
    // the train and everything of it (its doors, seats, straps) runs along the line together
    let passing = shaderUniforms.train < 100000.0;
    var axes = mat3x3<f32>(m[0].xyz, m[1].xyz, m[2].xyz);
    if (train && passing) {
        // carried along the line, and round its curve
        let u = streetAt(centre).y - shaderUniforms.train;
        let heading = bendAt(u).y;
        centre = onLine(centre, u);
        // all three: a person's bent leg or raised arm leans out of the upright
        axes = mat3x3<f32>(turnedBy(axes[0], heading), turnedBy(axes[1], heading), turnedBy(axes[2], heading));
    }
    // in the chase's wreck, the front car hangs from the one behind and comes down nose first:
    // it turns about its back end, in the upright plane along the line; once its roof breaks
    // under you it slides back off its coupling, carried down and away, and the patch of roof
    // that broke falls in through it
    let wreck = shaderUniforms.wreck;
    let slid = shaderUniforms.slid;
    var fallenIn = 1.0;
    let line = shaderUniforms.streetLine;
    let across = vec3<f32>(-line.w, 0.0, line.z);
    if (train && wreck.y > 0.0 && streetAt(centre).y < wreck.z) {
        let turn = vec2<f32>(cos(wreck.y), sin(wreck.y));
        let du = streetAt(centre).y - wreck.z;
        let dy = centre.y - wreck.w;
        centre += across * (du * turn.x - dy * turn.y - du + slid.x) + vec3<f32>(0.0, du * turn.y + dy * turn.x - dy + slid.y, 0.0);
        if (abs(seed - BREAK_SEED) < 0.005 && slid.z >= 0.0) {
            centre.y -= 0.5 * 30.0 * slid.z * slid.z;
            fallenIn = 1.0 - smoothstep(0.25, 0.7, slid.z);
        }
        axes = mat3x3<f32>(
            tipped(axes[0], across, turn),
            tipped(axes[1], across, turn),
            tipped(axes[2], across, turn)
        );
    }
    let running = select(1.0, select(0.0, 1.0, passing), train);

    // the dome camera's lens looks across the street until it has turned to you, then at you
    let away = material > 21.5 && material < 22.5;
    let toward = material > 22.5 && material < 23.5;
    let marks = shaderUniforms.marks;
    let shown = select(1.0, 1.0 - marks.y, away) * select(1.0, marks.y, toward);
    // the train's slide open at the platform; open, nothing of them is left (a cube of no
    // width still shows its sides, as flat squares in the doorway)
    let trainDoor = material > 27.5 && material < 28.5;
    let sliding = select(1.0, 1.0 - shaderUniforms.strike.y, trainDoor);
    let tucked = step(0.01, sliding);

    // the city's attack: a tentacle out of the wall, carried to where it strikes (along the
    // street in the chase, at you in the fall), out root first, a whip, then back in
    var struck = 1.0;
    if (lash) {
        let clock = shaderUniforms.strike.x;
        centre += shaderUniforms.lashAt.xyz;
        let emerged = clamp(clock / 0.35, 0.0, 1.0);
        let back = clamp((clock - 1.4) / 0.5, 0.0, 1.0);
        struck = select(0.0, 1.0, along < emerged && along < 1.0 - back) * step(0.0, clock);
        let whip = sin(clamp(clock / 1.4, 0.0, 1.0) * 3.14159) * along * along;
        centre += normalize(m[0].xyz) * whip * 7.0 * sin(clock * 7.0 - along * 2.5);
    }
    // what the city throws at you in the fall: built out of sight, carried to where it flies,
    // turning end over end, at its size (none: not shown)
    if (hurled) {
        let line = shaderUniforms.streetLine;
        let rel = centre - vec3<f32>(line.x, HURL_Y, line.y);
        let size = shaderUniforms.strike.z;
        let axis = normalize(vec3<f32>(0.6, 0.3, 0.75));
        centre = shaderUniforms.hurl.xyz + spun(rel, axis, shaderUniforms.hurl.w) * size;
        axes = mat3x3<f32>(
            spun(axes[0], axis, shaderUniforms.hurl.w) * size,
            spun(axes[1], axis, shaderUniforms.hurl.w) * size,
            spun(axes[2], axis, shaderUniforms.hurl.w) * size
        );
        struck = step(0.001, size);
    }
    // the green portal's ring: its cubes fly in from all round and lock together, a few at a
    // time, then the ring turns slowly about its middle; the shards round it turn faster
    if (ring) {
        let rift = shaderUniforms.rift;
        let rel = centre - rift.yzw;
        let h = fract(seed * 7.31 + rel.x * 0.37 + rel.z * 0.53 + rel.y * 0.71);
        let k = clamp((rift.x - h * 0.6) / 0.8, 0.0, 1.0);
        let come = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);
        let far = rel * (2.5 + h * 3.0) + vec3<f32>(0.0, 8.0 + h * 12.0, 0.0);
        let turn = time * select(0.35, 0.9, length(rel.xz) > 10.5) + rift.x * 0.6;
        let around = vec2<f32>(rel.x * cos(turn) - rel.z * sin(turn), rel.x * sin(turn) + rel.z * cos(turn));
        let placed = vec3<f32>(around.x, rel.y + sin(time * 2.0 + h * 6.28) * 0.15, around.y);
        centre = rift.yzw + mix(far, placed, come);
        struck = step(0.0, rift.x) * smoothstep(0.0, 0.25, k);
    }
    // a tentacle comes up out of its hole, and writhes, further the nearer its tip
    if (grasp) {
        let i = u32(seed * 16.0);
        let open = holeFor(i);
        let up = clamp(open / HOLE_RISE, 0.0, 1.0);
        centre.y -= (1.0 - up * up * (3.0 - 2.0 * up)) * (HOLE_DEEP + HOLE_TALL);
        let far = smoothstep(0.35, 1.0, along) * HOLE_WRITHE;
        centre.x += sin(time * 2.1 + along * 7.0 + seed * 40.0) * far;
        centre.z += cos(time * 1.7 + along * 6.0 + seed * 23.0) * far;
        struck = step(0.0, open);
    }
    // a mouth gnashes: its teeth come in toward the middle and forward, the gums heaving after
    // them, its tentacles whipping and grabbing. The great one opens as the shutter goes, and bites
    // down on it; the others burst out in their turn (`burst`: which was last, and how long ago)
    if (maw) {
        let k = seed * 16.0;
        let i = u32(k);
        let ring = floor(fract(k) * MOUTH_RINGS);
        let mouth = MOUTHS[i];
        let n = facingOf(i);
        let middle = streetPlace(mouth.z, mouth.x, mouth.y);
        let rel = m[3].xyz - middle;
        let flat = rel - n * dot(rel, n);
        let inward = -flat / max(length(flat), 0.001);
        let chomp = select(0.0, chompOf(shaderUniforms.marks.w), i == 0u);
        let bite = max(gnashOf(time, ring), chomp) * shaderUniforms.gnash;
        let tooth = material > 51.5 && material < 52.5;
        let reach = select(0.25 * (1.0 - along), along, tooth);
        let heave = select(sin(time * 1.3 + length(flat) * 0.11 + seed * 90.0) * 0.008 * shaderUniforms.gnash, bite * GNASH_LIFT * along, tooth);
        var moved = (inward * bite * GNASH_CLOSE * reach + n * heave) * mouth.w;
        if (material > 52.5) {
            let phase = fract(k * MOUTH_RINGS) * 40.0;
            let whip = sin(time * 2.6 + phase - along * 5.0) * GNASH_WRITHE;
            let grab = sin(time * 1.9 + phase * 1.7) * GNASH_GRAB;
            moved = (cross(n, inward) * whip + n * grab) * along * along * mouth.w * shaderUniforms.gnash;
        }
        // an eye's slit turns to find you, inside the iris
        if (material > 53.5 && ring > 0.5) {
            let toYou = shaderSystem.cameraPosition - m[3].xyz;
            let across = toYou - n * dot(toYou, n);
            moved += across / max(length(across), 0.001) * length(m[0].xyz) * 0.3;
        }
        var out = clamp(shaderUniforms.marks.w / GNASH_OPENS, 0.0, 1.0);
        if (i > 0u) {
            let last = u32(shaderUniforms.burst.x);
            let since = select(select(0.0, 1.0, i < last), smoothstep(0.0, BURST_OUT, shaderUniforms.burst.y), i == last);
            out = since;
        }
        // one bursting out comes from its middle, back inside what it breaks through
        let spread = select(1.0, 0.2 + 0.8 * out, i > 0u);
        centre = middle + (rel + moved) * spread;
        struck = out;
    }
    // the shutter's strips tip back about their own middles as they fall
    if (alive.tip > 0.0) {
        let line = shaderUniforms.streetLine;
        let axle = vec3<f32>(-line.w, 0.0, line.z);
        let strip = FLOOR_Y + (floor((centre.y - FLOOR_Y) / SHUTTER_STRIP) + 0.5) * SHUTTER_STRIP;
        let rise = vec3<f32>(0.0, centre.y - strip, 0.0);
        centre += spun(rise, axle, alive.tip) - rise;
        axes = mat3x3<f32>(spun(axes[0], axle, alive.tip), spun(axes[1], axle, alive.tip), spun(axes[2], axle, alive.tip));
    }
    centre.y += alive.lift * (1.0 - alive.loose) - alive.drop;
    // sucked into the quarter's pit: drawn in and wound round its middle
    if (alive.suck > 0.0) {
        let middle = streetPlace(PIT_S, PIT_U, centre.y);
        let rel = vec3<f32>(centre.x - middle.x, 0.0, centre.z - middle.z);
        let wound = spun(rel, vec3<f32>(0.0, 1.0, 0.0), alive.suck * alive.suck * PIT_WIND) * (1.0 - 0.85 * alive.suck);
        centre = vec3<f32>(middle.x + wound.x, centre.y, middle.z + wound.z);
    }
    // and are drawn in, down the great mouth's middle
    if (alive.pull > 0.0) {
        let middle = streetPlace(MOUTH_S, MOUTH_U, MOUTH_Y);
        let rel = vec3<f32>(centre.x - middle.x, 0.0, centre.z - middle.z) * (1.0 - alive.pull);
        centre = vec3<f32>(middle.x + rel.x, centre.y, middle.z + rel.z);
    }
    // the city gets out of a bursting mouth's way (but not the ground under you)
    let ground = (material > 12.5 && material < 14.5) || (material > 34.5 && material < 35.5) || (material > 36.5 && material < 38.5);
    if (!maw && !figure && !folk && !train && !ground) {
        centre = shoved(centre);
    }
    var size = alive.scale;
    var glitch = alive.glitch;
    if (figure) {
        let seen = select(select(select(0.0, shaderUniforms.sighting.z, abs(seed - SIGHT_NEAR) < 0.01), shaderUniforms.sighting.y, abs(seed - SIGHT_FAR) < 0.01), shaderUniforms.sighting.x, abs(seed - SIGHT_FIRST) < 0.01);
        let torn = glitchOf(shaderUniforms.sighting.w, cubeHash(m[3].xyz), time);
        centre += torn.shift;
        size *= torn.scale * step(0.001, seen);
        glitch = max(glitch, shaderUniforms.sighting.w);
    }
    if (fit > 0.0) {
        // a person turning: jolted, torn and blinking, but never shrinking away
        let torn = glitchOf(fit * 0.45, cubeHash(vec3<f32>(seed * 91.0, input.position.y, material)), time);
        centre += torn.shift;
        size *= torn.scale;
        glitch = max(glitch, fit);
    }

    let undone = undoneOf(centre, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, seed);
    centre = undone.pos;
    var built = builtOf(centre);
    // the train is already running as you arrive: it comes together in its own measures
    if (train) {
        built = trainBuiltOf(m[3].xyz, shaderUniforms.built);
    }
    // the way in is laid down ahead of you as you come to it
    if (shaderUniforms.front > FRONT_NONE) {
        let laid = aheadBuiltOf(shaderUniforms.front - streetAt(centre).y, centre.y, seed);
        built = Built(built.scale * laid.scale, max(built.glow, laid.glow));
    }
    // the cube is turned with the grid it was laid on (a street's): its axes are the matrix's
    // the road's slabs meet: no gap between them for the floor under it to show through
    // (the paved ground too, and an advert's face is one picture)
    let road = (material > 12.5 && material < 14.5) || (material > 34.5 && material < 35.5) || (material > 36.5 && material < 38.5);
    // nor between panes of glass: a window is one sheet, not a stack of cubes
    let pane = material > 1.5 && material < 2.5;
    let fill = select(select(vec3<f32>(1.0), vec3<f32>(1.0 / 0.94, 1.0, 1.0 / 0.94), road), vec3<f32>(1.0 / 0.94), pane);
    let p = input.position * fill * vec3<f32>(sliding, 1.0, 1.0) * undone.scale * built.scale * grown * running * shown * tucked * struck * fallenIn * size;
    let local = axes[0] * p.x + axes[1] * p.y + axes[2] * p.z;
    let normal = normalize(axes[0] * input.normal.x + axes[1] * input.normal.y + axes[2] * input.normal.z);
    let finalPos = vec4<f32>(centre + local, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vNormal = normal;
    out.vWorldPos = finalPos.xyz;
    out.vAlong = along;
    out.vKind = kind;
    out.vSeed = seed;
    out.vBuilt = built.glow;
    out.fFogDistance = (shaderSystem.view * finalPos).z;
    out.position = shaderSystem.viewProjection * finalPos;
    let torn = tornBy(centre, time);
    out.position.x += torn * out.position.w;
    out.vGlitch = max(glitch, select(0.0, 0.7, torn != 0.0));
    return out;
}
