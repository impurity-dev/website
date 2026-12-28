#include<sky-varyings>
#include<fog>

// The clouds are cubes in a slab overhead, marched cell by cell. Heights are in the slab's own
// units: its underside `CLOUD_BASE` over the eyes.
const CLOUD_BASE = 1.0;
const CLOUD_CELL = 0.16;
const CLOUD_LAYERS = 6;
const CLOUD_STEPS = 64;
const CLOUD_FAR = 18.0;
const BOLT_COLOR = vec3<f32>(0.72, 0.75, 1.0);

fn skyHash(p: vec2<f32>) -> f32 {
    var q = fract(vec3<f32>(p.x, p.y, p.x) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

fn skyNoise(p: vec2<f32>) -> f32 {
    let i = floor(p);
    var f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(skyHash(i), skyHash(i + vec2<f32>(1.0, 0.0)), f.x),
        mix(skyHash(i + vec2<f32>(0.0, 1.0)), skyHash(i + vec2<f32>(1.0, 1.0)), f.x), f.y);
}

/** Whether the cube at `cell` (x, layer, z) is cloud: thick banks deep, thin edges one cube. */
fn cloudCube(cell: vec3<f32>) -> bool {
    let p = cell.xz * CLOUD_CELL * 0.85;
    let bank = skyNoise(p * 0.9) * 0.62 + skyNoise(p * 2.6 + vec2<f32>(17.0, 5.0)) * 0.27
        + skyNoise(p * 6.5 + vec2<f32>(3.0, 29.0)) * 0.11;
    let thick = (bank - 0.52) * 20.0;
    return thick > 0.0 && cell.y >= 2.0 - min(thick * 0.5, 2.0) && cell.y <= 2.0 + thick;
}

struct Cloud {
    hit: bool,
    far: f32,
    normal: vec3<f32>,
    /** How near the edge of the face struck: 0 on the edge. */
    edge: f32,
    layer: f32,
    /** The cube's own shade, so neighbours read apart. */
    tint: f32,
};

/** The first cloud cube along `dir`, the whole bank drifted by `wind`. */
fn marchClouds(dir: vec3<f32>, wind: vec2<f32>) -> Cloud {
    var out = Cloud(false, CLOUD_FAR, vec3<f32>(0.0, -1.0, 0.0), 1.0, 0.0, 0.0);
    if (dir.y < 0.035) {
        return out;
    }
    // in cells from here on
    let d = vec3<f32>(dir.x + 1e-5, dir.y, dir.z + 1e-5);
    var t = CLOUD_BASE / d.y / CLOUD_CELL;
    let origin = vec3<f32>(wind.x / CLOUD_CELL, -CLOUD_BASE / CLOUD_CELL, wind.y / CLOUD_CELL);
    let enter = origin + d * t;
    var cell = vec3<f32>(floor(enter.x), 0.0, floor(enter.z));
    let way = sign(d);
    let delta = abs(1.0 / d);
    var next = t + (cell + max(way, vec3<f32>(0.0)) - enter) / d;
    next.y = t + delta.y;
    var normal = vec3<f32>(0.0, -1.0, 0.0);
    for (var i = 0; i < CLOUD_STEPS; i++) {
        if (cloudCube(cell)) {
            let at = fract(origin + d * (t + 0.001));
            let near = min(at, 1.0 - at) + abs(normal);
            out = Cloud(true, t * CLOUD_CELL, normal, min(near.x, min(near.y, near.z)), cell.y,
                skyHash(cell.xz + vec2<f32>(cell.y * 7.0)));
            return out;
        }
        if (next.x < next.y && next.x < next.z) {
            t = next.x;
            next.x += delta.x;
            cell.x += way.x;
            normal = vec3<f32>(-way.x, 0.0, 0.0);
        } else if (next.z < next.y) {
            t = next.z;
            next.z += delta.z;
            cell.z += way.z;
            normal = vec3<f32>(0.0, 0.0, -way.z);
        } else {
            t = next.y;
            next.y += delta.y;
            cell.y += 1.0;
            normal = vec3<f32>(0.0, -1.0, 0.0);
        }
        if (cell.y >= f32(CLOUD_LAYERS) || t * CLOUD_CELL > CLOUD_FAR) {
            break;
        }
    }
    return out;
}

/** The fork's wander at height `h`: straight runs between kinks. */
fn boltJag(h: f32, seed: f32) -> f32 {
    let i = floor(h);
    return mix(skyHash(vec2<f32>(i, seed)), skyHash(vec2<f32>(i + 1.0, seed)), fract(h)) - 0.5;
}

/** How brightly the fork shows at `x` radians across from its bearing and `h` up. */
fn bolt(x: f32, h: f32, seed: f32) -> f32 {
    if (h < 0.0 || h > 0.42 || abs(x) > 0.6) {
        return 0.0;
    }
    let trunk = boltJag(h * 22.0, seed) * 0.05 + boltJag(h * 71.0, seed + 3.0) * 0.016;
    let far = abs(x - trunk);
    var light = smoothstep(0.0028, 0.0008, far) + exp(-far * 70.0) * 0.22;
    // a branch leaving it a little way down
    let fork = 0.16 + 0.1 * skyHash(vec2<f32>(seed, 9.0));
    if (h < fork && h > fork * 0.35) {
        let off = abs(x - trunk - (fork - h) * 0.55 - boltJag(h * 55.0, seed + 7.0) * 0.02);
        light += smoothstep(0.0018, 0.0005, off) * 0.7 + exp(-off * 110.0) * 0.08;
    }
    return light * smoothstep(0.42, 0.28, h);
}

/** How far under the rim of the canyon its floor is, the width of one terrace, and how many steps lead down to it. */
const CANYON_DEEP: f32 = 150.0;
const CANYON_STEP: f32 = 15.0;
const CANYON_TERRACES: f32 = 9.0;

/** The canyon's floor at `p` (across, along): terraces stepping down to a winding gorge, the lip of each torn ragged. */
fn canyonLevel(p: vec2<f32>) -> f32 {
    let w = abs(p.x + 38.0 * sin(p.y * 0.011) + 14.0 * sin(p.y * 0.037));
    let rag = skyHash(vec2<f32>(floor(p.y / 11.0), floor(w / CANYON_STEP))) * 4.5;
    let terrace = floor(max(w - rag, 0.0) / CANYON_STEP);
    return -CANYON_DEEP + min(terrace, CANYON_TERRACES) * (CANYON_DEEP / CANYON_TERRACES - 0.1);
}

/** A crackle across a wall: a jagged line along `q` (along, up), alive only where `seed` says. */
fn wallArc(q: vec2<f32>, seed: f32) -> f32 {
    let at = floor(q.x / 70.0);
    if (skyHash(vec2<f32>(at, seed)) < 0.72) {
        return 0.0;
    }
    let mid = -CANYON_DEEP * (0.15 + 0.7 * skyHash(vec2<f32>(at, seed + 4.0)));
    let off = abs(q.y - mid - boltJag(q.x * 0.21, seed + at) * 14.0 - boltJag(q.x * 0.9, seed + at + 2.0) * 3.0);
    return smoothstep(0.9, 0.15, off) + exp(-off * 0.35) * 0.25;
}

/**
 * The canyon the street fell into: terraces of dark voxel stone stepping down a hundred and fifty
 * metres to a winding gorge, each wall banded in strata with heat in the seams, lightning
 * crawling across the ledges and forking up out of the depths, a snow of static over it.
 * `dir` points down; `time` is stepped slowly so the static and the arcs never strobe.
 */
fn chasmOf(dir: vec3<f32>, time: f32, jitter: f32) -> vec3<f32> {
    let down = max(-dir.y, 0.05);
    let beat = floor(time * 1.4 * jitter);
    let strike = step(0.55, skyHash(vec2<f32>(beat, 3.0))) * jitter;
    let tick = floor(time * 2.0 * jitter);
    var col = vec3<f32>(0.012, 0.0, 0.006);

    // march the ray down into it, coarser the farther it goes
    var t = 1.0;
    var before = vec3<f32>(0.0);
    for (var i = 0; i < 72; i++) {
        let p = dir * t;
        let ground = canyonLevel(p.xz);
        if (p.y < ground) {
            let wall = abs(canyonLevel(before.xz) - ground) > 0.5;
            let terrace = floor((ground + CANYON_DEEP) / 16.0);
            let tone = 0.4 + 0.6 * skyHash(vec2<f32>(terrace, 1.0));
            var body = vec3<f32>(0.045, 0.006, 0.014) * tone;
            if (wall) {
                // strata: bands of rock, a seam of heat between them
                let band = p.y / 4.5;
                body *= 0.55 + 0.9 * skyHash(vec2<f32>(floor(band), terrace));
                body += vec3<f32>(0.5, 0.03, 0.02) * (1.0 - smoothstep(0.0, 0.08, fract(band))) * (0.3 + 0.7 * skyHash(vec2<f32>(floor(band), terrace + 9.0)));
                // lightning crawling across it, stepped, lighting the rock it touches
                let along = p.x * 0.7 + p.z * 0.7;
                body += vec3<f32>(0.8, 0.88, 1.0) * wallArc(vec2<f32>(along, p.y), tick) * 1.6 * jitter;
            } else {
                // the top of a ledge: a grid of cubes, a thread of heat at each join
                let cell = fract(p.xz / 3.0);
                let edge = min(min(cell.x, 1.0 - cell.x), min(cell.y, 1.0 - cell.y));
                body += vec3<f32>(0.4, 0.03, 0.02) * (1.0 - smoothstep(0.02, 0.07, edge)) * (0.2 + 0.5 * skyHash(floor(p.xz / 3.0)));
            }
            // a strike lights the whole of it, the nearer the more
            body *= 1.0 + strike * 3.0 * exp(-t * 0.006);
            // far down and far off it closes into a red murk
            let murk = 1.0 - exp(-t * 0.0045);
            col = mix(body, vec3<f32>(0.06, 0.004, 0.012), murk);
            break;
        }
        before = p;
        t += 2.0 + t * 0.045;
    }

    // lightning forking up out of the depths, a few times in ten seconds, held for a beat
    let bearing = skyHash(vec2<f32>(beat, 7.0)) * 6.2832;
    let across = atan2(dir.z, dir.x) - bearing;
    let wrap = abs(fract(across / 6.2832 + 0.5) - 0.5) * 6.2832;
    let trunk = boltJag(-dir.y * 30.0, beat) * 0.1 + boltJag(-dir.y * 90.0, beat + 3.0) * 0.03;
    let far = abs(wrap - 0.4 - trunk);
    let fork = (smoothstep(0.012, 0.002, far) + exp(-far * 22.0) * 0.25) * strike * smoothstep(0.0, 0.3, down);
    col += vec3<f32>(0.85, 0.9, 1.0) * fork * 2.0 + vec3<f32>(0.5, 0.08, 0.1) * strike * 0.12;
    // the static, a coarse snow over all of it, stepped, never faster than a few a second
    let snow = skyHash(floor(dir.xz / down * 90.0) + vec2<f32>(floor(time * 2.5 * jitter), 1.0));
    col += vec3<f32>(0.5, 0.5, 0.55) * step(0.93, snow) * 0.35 * jitter + vec3<f32>(0.03) * snow * jitter;
    // up toward the horizon it closes into the dark of the smog
    return col * smoothstep(0.0, 0.22, down);
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let dir = normalize(input.vDirection);
    let up = clamp(dir.y, 0.0, 1.0);

    // Simple atmospheric gradient. Turbidity washes the zenith toward the horizon colour.
    let haze = clamp(shaderUniforms.turbidity / 10.0, 0.0, 1.0);
    // smog lit from below by a city you cannot see
    let horizon = vec3<f32>(0.20, 0.05, 0.06);
    let zenith = mix(vec3<f32>(0.01, 0.008, 0.012), horizon, haze * 0.2);
    var col = mix(horizon, zenith, pow(up, 0.5));

    // A dim, bloody smear where the sun should be.
    let sunDir = normalize(shaderUniforms.sunPosition);
    let sunAmount = max(dot(dir, sunDir), 0.0);
    col += vec3<f32>(0.6, 0.1, 0.1) * pow(sunAmount, 8.0) * 0.15;

    // before anything has turned: a low overcast over a wet city. Heavy cloud drifting in two
    // layers, its belly lit sodium-orange toward the city and a cold teal elsewhere, the moon
    // only a smothered patch behind it
    let time = shaderUniforms.time;
    var night = mix(vec3<f32>(0.03, 0.052, 0.068), vec3<f32>(0.004, 0.007, 0.012), pow(up, 0.4));
    let moon = normalize(vec3<f32>(0.9, 0.21, 0.37));
    let flat = normalize(vec2<f32>(dir.x, dir.z) + vec2<f32>(0.0001));
    let city = pow(max(dot(flat, normalize(moon.xz)), 0.0), 3.0);
    night += vec3<f32>(0.1, 0.14, 0.2) * pow(max(dot(dir, moon), 0.0), 30.0);

    // the lightning lights the whole sky a little, and the cloud round it a lot
    let strike = shaderUniforms.strike;
    let toward = max(dot(flat, strike.xy), 0.0);
    let flash = strike.z * (0.12 + 0.88 * pow(toward, 6.0));
    night += BOLT_COLOR * flash * 0.09;

    let cloud = marchClouds(dir, vec2<f32>(time * 0.03, time * 0.012));
    var shade = 0.0;
    if (cloud.hit) {
        // bellies darkest and lit from below by the city; sides catch the moon
        let under = max(-cloud.normal.y, 0.0);
        let lit = max(dot(cloud.normal, moon), 0.0);
        let glow = mix(vec3<f32>(0.035, 0.085, 0.1), vec3<f32>(0.3, 0.12, 0.045), city);
        let lift = cloud.layer / f32(CLOUD_LAYERS);
        var body = vec3<f32>(0.008, 0.013, 0.022) + vec3<f32>(0.048, 0.066, 0.095) * (1.0 - under)
            + vec3<f32>(0.08, 0.11, 0.16) * lit
            + glow * exp(-up * 3.2) * (0.2 + 0.55 * under) * (1.0 - lift);
        body *= 0.78 + 0.44 * cloud.tint;
        body += BOLT_COLOR * flash * (0.2 + 0.35 * under + 0.2 * (1.0 - lift));
        // a thin line round each face, lost with distance before it can shimmer
        let line = (1.0 - smoothstep(0.03, 0.09, cloud.edge)) * exp(-cloud.far * 0.35);
        body *= 1.0 + line * 0.55;
        shade = 1.0 - smoothstep(CLOUD_FAR * 0.35, CLOUD_FAR, cloud.far);
        night = mix(night, body, shade);
    }
    // the city's own glare along the horizon
    night += mix(vec3<f32>(0.02, 0.06, 0.08), vec3<f32>(0.36, 0.13, 0.04), city) * exp(-up * 11.0);

    // The skybox sits `skyDistance` units away, so fog it like geometry at that range. The
    // overcast keeps its shape above the haze, which takes it only low down: else thick air
    // would leave one flat colour overhead.
    let angrySky = applyFog(col * shaderUniforms.luminance, shaderUniforms.skyDistance);
    let calmSky = mix(night * shaderUniforms.luminance, scene.vFogColor.rgb, exp(-max(dir.y, 0.0) * 9.0));
    col = mix(angrySky, calmSky, shaderUniforms.calm);

    // the fork itself, over the haze, its top lost in the cloud it comes out of
    if (strike.z > 0.0) {
        let across = atan2(flat.y * strike.x - flat.x * strike.y, dot(flat, strike.xy));
        let fork = bolt(across, dir.y, strike.w) * strike.z * (1.0 - shade * 0.6);
        col += BOLT_COLOR * fork * 2.6 * shaderUniforms.calm;
    }

    // looking down, with the street falling: a chasm instead of more sky
    if (dir.y < 0.0 && shaderUniforms.chasm > 0.001) {
        let lip = smoothstep(0.0, -0.06, dir.y) * shaderUniforms.chasm;
        col = mix(col, chasmOf(dir, time, shaderUniforms.jitter), lip);
    }

    let beyond = scene.vEyePosition.xyz + dir * BANK_FAR * 4.0;
    return vec4<f32>(applyBanks(col, beyond, input.position.xy), 1.0);
}
