#include<lattice-varyings>
#include<voxel>
#include<fog>
#include<hash>
#include<swell-light>
#include<turn>
#include<noise>
#include<alive>

// Each material's colour, lit by a moon from above and the city's glow from below. The numbers
// are `Material` in `engine/voxels/town.ts` (a test keeps them equal).
const CONCRETE: f32 = 0.0;
const STONE: f32 = 1.0;
const GLASS: f32 = 2.0;
const WARM: f32 = 3.0;
const COOL: f32 = 4.0;
const METAL: f32 = 5.0;
const TRIM: f32 = 6.0;
const AWNING: f32 = 7.0;
const LANTERN: f32 = 8.0;
const NEON: f32 = 9.0;
const ROOF: f32 = 10.0;
const TENDRIL: f32 = 11.0;
const SCREEN: f32 = 12.0;
const ASPHALT: f32 = 13.0;
const PAINT: f32 = 14.0;
const TRAIN: f32 = 15.0;
const TRAINLIT: f32 = 16.0;
const SKIN: f32 = 17.0;
const CLOTH: f32 = 18.0;
const HAIR: f32 = 19.0;
const BROLLY: f32 = 20.0;
const DOORS: f32 = 21.0;
const LENSAWAY: f32 = 22.0;
const LENSTOWARD: f32 = 23.0;
const OURS: f32 = 24.0;
const PORTAL: f32 = 25.0;
const VEIL: f32 = 26.0;
const LASH: f32 = 27.0;
const TRAINDOOR: f32 = 28.0;
const TRAINSEAT: f32 = 29.0;
const TRAINTRIM: f32 = 30.0;
const HURL: f32 = 31.0;
// our green: still, steady light (`OURS` in `engine/effects/turn.ts`)
const OURS_GREEN = vec3<f32>(0.15, 1.0, 0.4);

fn isMaterial(kind: f32, which: f32) -> bool {
    return abs(kind - which) < 0.5;
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let kind = input.vKind;
    let seed = input.vSeed;
    let anger = streetAnger(input.vWorldPos);
    let calm = shaderUniforms.calmAccent.rgb;
    let angry = shaderUniforms.accent.rgb;
    let accent = mix(calm, angry, anger);
    // the dark seam between cubes that makes the grid read
    let seam = edgeMask(input.vLocalPos, 0.06);
    // each building its own concrete (slate, umber, sage or plum), each cube a whisper off it:
    // still one surface, never noise
    let pick = fract(seed * 13.7);
    var concrete = vec3<f32>(0.055, 0.065, 0.085);
    if (pick > 0.25) { concrete = vec3<f32>(0.085, 0.07, 0.06); }
    if (pick > 0.5) { concrete = vec3<f32>(0.06, 0.075, 0.068); }
    if (pick > 0.75) { concrete = vec3<f32>(0.08, 0.06, 0.08); }
    let tone = 0.85 + 0.3 * fract(seed * 29.3);
    let grain = 0.94 + 0.12 * hash2(floor(input.vWorldPos.xz * 2.0) + floor(input.vWorldPos.y * 2.0));

    var base = concrete;
    var glow = vec3<f32>(0.0);
    if (isMaterial(kind, STONE)) { base = concrete * 1.9 + vec3<f32>(0.02); }
    if (isMaterial(kind, GLASS)) { base = vec3<f32>(0.03, 0.05, 0.08); }
    if (isMaterial(kind, METAL)) { base = vec3<f32>(0.22, 0.24, 0.27); }
    if (isMaterial(kind, TRIM)) { base = vec3<f32>(0.06, 0.06, 0.07); }
    if (isMaterial(kind, ROOF)) { base = vec3<f32>(0.09, 0.09, 0.1); }
    if (isMaterial(kind, AWNING)) {
        // its building's colour: magenta, teal or amber, faded
        let pick = fract(seed * 3.7);
        base = select(select(vec3<f32>(0.5, 0.32, 0.12), vec3<f32>(0.08, 0.36, 0.4), pick < 0.66), vec3<f32>(0.42, 0.1, 0.32), pick < 0.33);
        base = mix(base, vec3<f32>(0.3, 0.04, 0.05), anger);
    }
    if (isMaterial(kind, WARM)) {
        base = vec3<f32>(0.05);
        // a lived-in light, the odd one flickering; red once the change has come
        let flicker = select(1.0, 0.6 + 0.4 * step(0.3, fract(sin(time * 3.0 + seed * 91.0) * 43.1)), fract(seed * 71.3) > 0.97);
        glow = mix(vec3<f32>(1.0, 0.62, 0.3), vec3<f32>(1.0, 0.1, 0.08), anger) * 1.25 * flicker;
    }
    if (isMaterial(kind, COOL)) {
        base = vec3<f32>(0.05);
        glow = mix(vec3<f32>(0.55, 0.85, 1.0), vec3<f32>(0.9, 0.12, 0.15), anger) * 1.05;
    }
    if (isMaterial(kind, SCREEN)) {
        base = vec3<f32>(0.08);
        glow = mix(vec3<f32>(0.85, 0.95, 1.0), vec3<f32>(1.0, 0.2, 0.2), anger) * 1.4;
    }
    if (isMaterial(kind, NEON)) {
        // each building's tubes their own colour: cyan, magenta, violet or amber; red once turned
        base = vec3<f32>(0.05);
        let hue = fract(seed * 5.3);
        var tube = vec3<f32>(0.25, 0.9, 1.0);
        if (hue > 0.3) { tube = vec3<f32>(1.0, 0.25, 0.85); }
        if (hue > 0.55) { tube = vec3<f32>(0.6, 0.35, 1.0); }
        if (hue > 0.8) { tube = vec3<f32>(1.0, 0.65, 0.2); }
        glow = mix(tube, angry, anger) * 2.6;
    }
    if (isMaterial(kind, LANTERN)) {
        base = vec3<f32>(0.06, 0.03, 0.02);
        // the change puts them out one by one: each has its own moment
        let gone = step(0.15 + 0.8 * fract(seed * 37.1), anger);
        glow = vec3<f32>(1.0, 0.55, 0.25) * 1.8 * (1.0 - gone);
    }
    if (isMaterial(kind, TENDRIL)) {
        base = vec3<f32>(0.08, 0.02, 0.03);
        glow = angry * (0.2 + 0.8 * swellLight(input.vAlong, input.vWorldPos, seed, time));
    }

    // the train: brushed silver, its doors a shade darker, blue moquette on the benches, chrome
    if (isMaterial(kind, TRAIN)) { base = vec3<f32>(0.34, 0.36, 0.4); }
    if (isMaterial(kind, TRAINDOOR)) { base = vec3<f32>(0.26, 0.28, 0.32); }
    if (isMaterial(kind, TRAINSEAT)) { base = vec3<f32>(0.08, 0.14, 0.34); }
    if (isMaterial(kind, TRAINTRIM)) { base = vec3<f32>(0.5, 0.52, 0.56); }
    if (isMaterial(kind, TRAINLIT)) {
        base = vec3<f32>(0.05);
        glow = mix(vec3<f32>(0.75, 0.95, 1.0), vec3<f32>(1.0, 0.15, 0.15), anger) * 2.4;
    }
    // people: a skin tone, a dark coat, hair (now and then dyed neon), each by the person's seed
    if (isMaterial(kind, SKIN)) {
        let tone = fract(seed * 17.3);
        base = mix(vec3<f32>(0.85, 0.62, 0.5), vec3<f32>(0.42, 0.27, 0.19), tone);
    }
    if (isMaterial(kind, CLOTH)) {
        let pick = fract(seed * 11.7);
        base = vec3<f32>(0.13, 0.13, 0.16);
        if (pick > 0.25) { base = vec3<f32>(0.1, 0.17, 0.34); }
        if (pick > 0.45) { base = vec3<f32>(0.36, 0.09, 0.14); }
        if (pick > 0.6) { base = vec3<f32>(0.18, 0.23, 0.13); }
        if (pick > 0.75) { base = vec3<f32>(0.38, 0.38, 0.42); }
        // now and then a jacket you would see across a street
        if (pick > 0.9) { base = vec3<f32>(0.75, 0.52, 0.1); }
    }
    if (isMaterial(kind, HAIR)) {
        let pick = fract(seed * 23.9);
        base = select(vec3<f32>(0.03, 0.025, 0.02), vec3<f32>(0.1, 0.06, 0.035), pick > 0.5);
        if (pick > 0.88) { glow = mix(vec3<f32>(1.0, 0.3, 0.75), vec3<f32>(0.3, 0.9, 1.0), fract(seed * 3.1)) * 0.6; }
    }
    if (isMaterial(kind, BROLLY)) {
        // a clear umbrella with a lit rim: a little of its colour through the rain
        base = vec3<f32>(0.04);
        let hue = fract(seed * 5.3);
        var rim = vec3<f32>(0.25, 0.9, 1.0);
        if (hue > 0.4) { rim = vec3<f32>(1.0, 0.25, 0.85); }
        if (hue > 0.75) { rim = vec3<f32>(1.0, 0.65, 0.2); }
        glow = mix(rim, angry, anger) * 0.9;
    }
    if (isMaterial(kind, DOORS)) {
        // dark glass, the room's light only a smear behind it
        base = vec3<f32>(0.02, 0.03, 0.05);
        glow = mix(vec3<f32>(0.2, 0.55, 0.7), angry, anger) * 0.12;
    }
    // a dome camera's lens: dark looking away; catching the light, steady, once it looks at you
    // (no red while calm: the change brings that)
    if (isMaterial(kind, LENSAWAY)) { base = vec3<f32>(0.02, 0.02, 0.025); }
    if (isMaterial(kind, LENSTOWARD)) {
        base = vec3<f32>(0.02);
        glow = mix(vec3<f32>(0.8, 0.95, 1.0), angry, anger) * 2.4;
    }
    // our ground: green and steady
    if (isMaterial(kind, OURS)) {
        base = vec3<f32>(0.02, 0.07, 0.035);
        glow = OURS_GREEN * 0.35;
    }
    // the portal: a ring of our green, and a light inside it that turns slowly
    // the portal's ring: green cubes, the light running round it, brightest at its inner edge
    if (isMaterial(kind, PORTAL)) {
        let rift = shaderUniforms.rift;
        let rel = input.vWorldPos - rift.yzw;
        let bearing = atan2(rel.z, rel.x);
        let run = 0.5 + 0.5 * sin(bearing * 6.0 - time * 5.0 + seed * 6.28);
        let inner = 1.0 - smoothstep(8.0, 11.0, length(rel.xz));
        base = vec3<f32>(0.0, 0.035, 0.012);
        glow = vec3<f32>(0.03, 1.0, 0.28) * (0.15 + 0.55 * run * run + 0.3 * inner);
    }
    // what the city throws: a slab of its road, cracked through with its red
    if (isMaterial(kind, HURL)) {
        let crack = step(0.82, hash2(floor(input.vWorldPos.xz * 2.0) + floor(input.vWorldPos.y * 2.0)));
        base = vec3<f32>(0.03, 0.03, 0.035);
        glow = angry * crack * 1.6;
    }
    if (isMaterial(kind, VEIL)) {
        let p = input.vWorldPos;
        let swirl = 0.5 + 0.5 * sin(p.y * 1.3 + time * 2.2 + sin(p.x * 0.9 + time) * 2.0);
        base = vec3<f32>(0.0);
        glow = mix(OURS_GREEN * 0.8, vec3<f32>(0.7, 1.0, 0.8), swirl * swirl * 0.6) * 2.0;
    }
    // the lash: what the city grows, red
    if (isMaterial(kind, LASH)) {
        base = vec3<f32>(0.08, 0.02, 0.03);
        glow = angry * (0.4 + 0.8 * swellLight(input.vAlong, input.vWorldPos, seed, time));
    }
    let road = isMaterial(kind, ASPHALT) || isMaterial(kind, PAINT);
    if (isMaterial(kind, ASPHALT)) { base = vec3<f32>(0.018, 0.02, 0.026); }
    if (isMaterial(kind, PAINT)) {
        // worn paint: pale, a little yellow, scuffed
        base = vec3<f32>(0.34, 0.32, 0.25) * (0.65 + 0.35 * hash2(floor(input.vWorldPos.xz * 3.0)));
    }

    // lit from above by a cold sky, and from below by the street's own light
    let moon = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let lit = max(dot(n, moon), 0.0) * 0.55 + 0.25 + max(-n.y, 0.0) * 0.15;
    var col = base * tone * grain * lit;
    col *= 1.0 - seam * select(0.7, 0.15, road);
    // the street's colour washes the lower walls, the calm cyan or the angry red
    let wash = exp(-max(input.vWorldPos.y, 0.0) * 0.07) * select(0.06, 0.015, road);
    col += accent * wash * (1.0 - seam);
    // light swells through each building, gently, along its edges
    col += accent * seam * 0.05 * swellLight(input.vAlong, input.vWorldPos, seed, time);
    col += glow * (1.0 - seam * 0.6);
    // the green portal's light on everything round it, falling off with distance
    let riftLight = shaderUniforms.glow;
    if (riftLight.w > 0.0) {
        let toward = riftLight.xyz - input.vWorldPos;
        let far = length(toward);
        let facing = max(dot(n, toward / max(far, 0.001)), 0.0) * 0.8 + 0.2;
        col += OURS_GREEN * riftLight.w * facing * (0.35 + base * 4.0) * 220.0 / (far * far + 120.0);
    }

    // the road is wet: the signs' colours smeared across it, brightest at a low angle and in
    // the puddles, and the seams between its slabs filled in
    if (road && n.y > 0.5) {
        let view = normalize(shaderSystem.cameraPosition - input.vWorldPos);
        let grazing = pow(1.0 - max(view.y, 0.0), 3.0);
        let p = input.vWorldPos.xz;
        let puddle = smoothstep(0.55, 0.75, noise3(vec3<f32>(p * 0.09, 1.7)));
        let wet = 0.35 + 0.65 * puddle;
        // streaks of colour running toward you, as reflections do
        let streak = 0.5 + 0.5 * sin(p.x * 0.23 - p.y * 0.31 + noise3(vec3<f32>(p * 0.05, 3.1)) * 6.0);
        let hue = mix(vec3<f32>(0.2, 0.85, 1.0), vec3<f32>(1.0, 0.25, 0.8), streak);
        let smear = mix(hue, angry, anger) * (0.01 + 0.09 * grazing) * wet;
        col = col * (1.0 - 0.5 * puddle) + smear * (1.0 - seam * 0.3);
        // rain landing in the puddles: rings that come and go
        let drop = hash2(floor(p * 4.0) + vec2<f32>(floor(time * 3.0)));
        col += vec3<f32>(0.4, 0.6, 0.7) * puddle * step(0.985, drop) * 0.35;
    }

    // the front of the change burns along every edge as it passes
    col += vec3<f32>(1.0, 0.18, 0.3) * turnEdge(input.vWorldPos) * (0.08 + seam * 1.4);

    // people catch the street's neon on their sides, so they stand out from the walls
    if (kind > 16.5 && kind < 19.5) {
        col += accent * 0.12 * (1.0 - abs(n.y)) * (1.0 - seam * 0.5);
    }

    // the build's front: each cube burns bright along its edges as it comes in, then cools
    col += vec3<f32>(0.45, 0.9, 1.0) * input.vBuilt * (0.3 + seam * 2.4);

    // riding through the tunnel: dark, but for the lamps going by the windows, a flash each
    let tunnelLight = shaderUniforms.tunnel;
    if (tunnelLight >= 0.0) {
        col *= mix(0.18, 1.6, tunnelLight);
    }
    col = applyFog(col, input.fFogDistance);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
