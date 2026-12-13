#include<palette>
#include<noise>

// The look of what the Watcher grows or takes over (owner, 2026-12-13: the cinders over the vector
// looks): charred through and fleshy by turns. Where it is char, embers wake in the thin places
// and a wash of heat runs out through it; where it is flesh, it is dark and wet with veins that
// beat. Everything of the Watcher's wears it, the tentacles, the sacs, the maw, the eye, the
// drones, so that it reads as one hand and never as the city's own steel or its warm light.
// No thin bright outlines: light is soft and lives in the material. It is never bright: this is
// evil, and it lurks. Mostly flesh (owner, 2026-12-13: fleshy and horrific, even in its structures),
// with a slow swell running through it and ripples riding on that, as the sea's do, and a faint
// electric crackle on the crests.
const FLESH = vec3<f32>(0.06, 0.012, 0.02);
const BLOOD = vec3<f32>(0.8, 0.07, 0.1);
const WET = vec3<f32>(0.8, 0.4, 0.42);
const CHAR_DARK = vec3<f32>(0.02, 0.015, 0.014);
const CHAR_PALE = vec3<f32>(0.075, 0.052, 0.042);
const EMBER_DEEP = vec3<f32>(0.7, 0.07, 0.025);
const EMBER_HOT = vec3<f32>(0.9, 0.24, 0.05);
/** The whole skin's light is kept under this: it is never bright. */
const DIM = 0.45;

/** The dark body of a flesh surface facing `n`, lit faintly from above, with a wet sheen. */
fn fleshBody(n: vec3<f32>) -> vec3<f32> {
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let facing = max(dot(n, sunDir), 0.0);
    return FLESH * (facing * 0.5 + 0.18) * 3.0 + WET * pow(facing, 10.0) * 0.07;
}

/** Char: ash grey to black, varied cube to cube, a little lighter facing up. */
fn charBody(p: vec3<f32>, n: vec3<f32>) -> vec3<f32> {
    return mix(CHAR_DARK, CHAR_PALE, noise3(p * 1.9)) * (0.7 + 0.6 * max(n.y, 0.0));
}

/**
 * A swell running along a structure, as the sea's does: a long slow crest with ripples riding on
 * it, wandering as they go. 0 between crests, 1 on one.
 */
fn swellOf(p: vec3<f32>, along: f32, seed: f32, time: f32) -> f32 {
    let bend = 0.8 * sin(p.x * 0.05 + p.z * 0.04 + time * 0.3);
    let crest = 0.5 + 0.5 * sin(along * 7.0 - time * 1.1 + seed * 6.2831 + bend);
    let ripple = 0.5 + 0.5 * sin(along * 31.0 - time * 2.6 + noise3(p * 0.3) * 5.0 + seed * 11.0);
    return pow(crest, 3.0) * (0.55 + 0.45 * ripple);
}

/**
 * The light in the char: embers where it is thin, the swell running out through it (`along`: 0 at
 * the source, 1 far off), a little more on a cube's edge (`rim`, 0 to 1) but never a line.
 */
fn emberOf(p: vec3<f32>, along: f32, seed: f32, time: f32, rim: f32) -> vec3<f32> {
    let char = noise3(p * 0.55 + vec3<f32>(seed * 7.0));
    let thin = smoothstep(0.48, 0.78, char);
    let wash = swellOf(p, along, seed, time);
    return mix(EMBER_DEEP, EMBER_HOT, wash) * (thin * (0.2 + 0.9 * wash) * (0.5 + rim) + rim * 0.1) * DIM;
}

/**
 * Flesh light: veins at two scales that beat with the swell, a wet sheen as it crests, and a faint
 * electric crackle running along them on the crest.
 */
fn veinsOf(p: vec3<f32>, along: f32, seed: f32, time: f32, rim: f32) -> vec3<f32> {
    let big = 1.0 - smoothstep(0.02, 0.075, abs(noise3(p * 0.4 + vec3<f32>(seed * 3.0, 4.1, 2.2)) - 0.5));
    let fine = 1.0 - smoothstep(0.03, 0.09, abs(noise3(p * 1.3 + vec3<f32>(seed * 9.0, 1.3, 6.2)) - 0.5));
    let pulse = swellOf(p, along, seed, time);
    let beat = heartbeat(time * 0.9 - along * 1.2 + seed * 3.0);
    let veins = max(big, fine * 0.6);
    // the crackle: a thin bright thread that jumps about the veins on the crest, and is gone
    let thread = pow(1.0 - abs(noise3(p * 0.9 + vec3<f32>(time * 1.7, seed * 5.0, time * 0.9)) * 2.0 - 1.0), 14.0);
    let spark = vec3<f32>(1.0, 0.45, 0.5) * thread * veins * pulse * pulse * 0.5;
    return (BLOOD * veins * (0.08 + 0.55 * pulse + 0.4 * beat) * (0.4 + rim) + WET * veins * pulse * rim * 0.2 + spark) * DIM;
}

/**
 * The Watcher's skin at `p` facing `n`: mostly flesh, with patches of char, big and slow. Muscle
 * ribbing runs across the flesh. `along` is where it is in its structure (0 root, 1 far end),
 * `rim` the cube's edge mask.
 */
fn skinOf(p: vec3<f32>, n: vec3<f32>, along: f32, seed: f32, time: f32, rim: f32) -> vec3<f32> {
    let flesh = smoothstep(0.3, 0.5, noise3(p * 0.13 + vec3<f32>(seed * 5.0, 1.7, 0.0)));
    let charred = charBody(p, n) + emberOf(p, along, seed, time, rim);
    let ribs = 0.75 + 0.25 * sin(along * 38.0 + noise3(p * 0.4) * 6.0);
    let fleshy = fleshBody(n) * 1.5 * ribs + veinsOf(p, along, seed, time, rim);
    return mix(charred, fleshy, flesh);
}
