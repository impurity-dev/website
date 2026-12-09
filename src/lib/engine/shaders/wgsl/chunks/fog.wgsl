// Babylon-style EXP2 fog driven by the scene uniforms Lite injects into every
// ShaderMaterial prelude. `scene.vFogInfos` is (mode, start, end, density).
fn fogExp2(distance: f32) -> f32 {
    let density = scene.vFogInfos.w;
    return clamp(exp2(-density * density * distance * distance * 1.4426950), 0.0, 1.0);
}

fn applyFog(color: vec3<f32>, distance: f32) -> vec3<f32> {
    return mix(scene.vFogColor.rgb, color, fogExp2(distance));
}

/** Fog as if `distance` were scaled — lets bright/elevated things punch through the murk. */
fn applyFogScaled(color: vec3<f32>, distance: f32, scale: f32) -> vec3<f32> {
    return applyFog(color, distance * scale);
}

// Banks of fog rolling over the water and through the streets: a real volume, marched from the
// eyes to whatever is seen, so walls stand in it and hide what lies behind them. The scene's
// fog `start` carries its clock and `end` how thick the banks are (exp2 fog reads neither).
const BANK_TOP = 46.0;
const BANK_NEAR = 6.0;
const BANK_FAR = 340.0;
const BANK_STEPS = 20;
const BANK_THICK = 0.085;

fn bankHash(p: vec3<f32>) -> f32 {
    var q = fract(p * 0.3183099 + vec3<f32>(0.11, 0.17, 0.13));
    q *= 17.0;
    return fract(q.x * q.y * q.z * (q.x + q.y + q.z));
}

fn bankNoise(p: vec3<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (3.0 - 2.0 * f);
    let low = mix(
        mix(bankHash(i), bankHash(i + vec3<f32>(1.0, 0.0, 0.0)), u.x),
        mix(bankHash(i + vec3<f32>(0.0, 1.0, 0.0)), bankHash(i + vec3<f32>(1.0, 1.0, 0.0)), u.x),
        u.y);
    let high = mix(
        mix(bankHash(i + vec3<f32>(0.0, 0.0, 1.0)), bankHash(i + vec3<f32>(1.0, 0.0, 1.0)), u.x),
        mix(bankHash(i + vec3<f32>(0.0, 1.0, 1.0)), bankHash(i + vec3<f32>(1.0, 1.0, 1.0)), u.x),
        u.y);
    return mix(low, high, u.z);
}

/** At `p`: how thick the fog is (clouds with clear air between, heaviest low down), and how lit. */
fn bankAt(p: vec3<f32>) -> vec2<f32> {
    let time = scene.vFogInfos.y;
    // the clouds travel downwind, and their billows turn over inside them a little faster
    let big = bankNoise((p - vec3<f32>(5.0, 0.0, 2.2) * time) * vec3<f32>(0.027, 0.07, 0.027));
    let small = bankNoise((p - vec3<f32>(7.5, -0.9, 4.0) * time) * vec3<f32>(0.085, 0.13, 0.085));
    let low = 1.0 - smoothstep(BANK_TOP * 0.2, BANK_TOP, p.y);
    let thick = smoothstep(0.5, 0.68, big * 0.68 + small * 0.32) * low;
    // billows catch the light, and so do the tops of the clouds
    let lit = smoothstep(0.25, 0.75, small) * 0.75 + smoothstep(0.0, BANK_TOP * 0.6, p.y) * 0.5;
    return vec2<f32>(thick, lit);
}

/** `color`, seen at `worldPos`, through the banks between there and the eyes. */
fn applyBanks(color: vec3<f32>, worldPos: vec3<f32>, pixel: vec2<f32>) -> vec3<f32> {
    let strength = scene.vFogInfos.z;
    if (strength <= 0.0) {
        return color;
    }
    let eye = scene.vEyePosition.xyz;
    let ray = worldPos - eye;
    let far = length(ray);
    let dir = ray / max(far, 0.001);
    // only the stretch of the ray that is under the top of the fog
    var start = BANK_NEAR;
    var stop = min(far, BANK_FAR);
    if (abs(dir.y) > 0.0001) {
        let top = (BANK_TOP - eye.y) / dir.y;
        if (dir.y > 0.0) { stop = min(stop, top); } else { start = max(start, top); }
    } else if (eye.y > BANK_TOP) {
        return color;
    }
    if (stop <= start) {
        return color;
    }
    // each pixel starts its steps a little differently, so they never show as shells
    let jitter = fract(52.9829189 * fract(dot(pixel, vec2<f32>(0.06711056, 0.00583715))));
    var through = 1.0;
    var glow = 0.0;
    var last = start;
    for (var i = 0; i < BANK_STEPS; i++) {
        // short steps near, long ones far
        let k = (f32(i) + 1.0) / f32(BANK_STEPS);
        let next = start + (stop - start) * k * k;
        let span = next - last;
        let at = eye + dir * (last + span * jitter);
        // thinning right in front of the eyes
        let near = smoothstep(BANK_NEAR, BANK_NEAR * 4.0, last + span * jitter);
        let bank = bankAt(at);
        let after = through * exp(-bank.x * near * span * BANK_THICK * strength);
        glow += (through - after) * bank.y;
        through = after;
        last = next;
    }
    // lit by the city it lies in: the air's own colour, lifted well above the dark behind it
    let hidden = 1.0 - through;
    let lit = glow / max(hidden, 0.001);
    let cloud = (scene.vFogColor.rgb * 3.6 + vec3<f32>(0.026, 0.032, 0.046)) * (0.45 + 1.15 * lit);
    return mix(color, cloud, min(hidden, 0.86));
}
