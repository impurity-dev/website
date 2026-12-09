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

    let beyond = scene.vEyePosition.xyz + dir * BANK_FAR * 4.0;
    return vec4<f32>(applyBanks(col, beyond, input.position.xy), 1.0);
}
