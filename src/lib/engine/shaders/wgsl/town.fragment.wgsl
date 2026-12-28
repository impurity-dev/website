#include<lattice-varyings>
#include<watcher-skin>
#include<palette>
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
const TRAINSTRIPE: f32 = 32.0;
const TRAINDARK: f32 = 33.0;
const TAILLIGHT: f32 = 34.0;
const GROUND: f32 = 35.0;
const LEAF: f32 = 36.0;
const BILLBOARD: f32 = 37.0;
const BOARD: f32 = 38.0;
const CHIP: f32 = 39.0;
const GOLD: f32 = 40.0;
const CLOCK: f32 = 41.0;
const WOOD: f32 = 42.0;
const MARBLE: f32 = 43.0;
const BRASS: f32 = 44.0;
const CANVAS: f32 = 45.0;
const AMBER: f32 = 46.0;
const WATCHING: f32 = 47.0;
const VOID: f32 = 48.0;
const GLOOM: f32 = 49.0;
const GRASP: f32 = 50.0;
const GUM: f32 = 51.0;
const TOOTH: f32 = 52.0;
const FEELER: f32 = 53.0;
const EYE: f32 = 54.0;
const CINDER: f32 = 21.0;
// a mouth's teeth are bone, bright against its gum (owner, 2026-12-26: so we can tell they are teeth)
const FANG = vec3<f32>(0.95, 0.9, 0.76);
const FANG_TIP = vec3<f32>(1.0, 0.97, 0.88);
const TOOTH_GAIN: f32 = 1.6;
const GUM_GAIN: f32 = 0.75;
const WATCHEYES: f32 = 55.0;
// the lamps beside the line, whose light goes by through the train: how far apart
const LINE_LAMPS = 44.0;
// our light: still, steady warm white (`OURS` in `engine/effects/turn.ts`), `OUR_LIGHT` here

// the point lights a district may set (`engine/effects/lamps.ts`)
const LAMP_COUNT: u32 = 16u;

fn isMaterial(kind: f32, which: f32) -> bool {
    return abs(kind - which) < 0.5;
}

/**
 * A scan pulse over a mouth, now and then: a hot line of code running in from the lip toward the
 * throat (`reach`, 0 at the outer lip to 1 at the throat), broken into bits that flicker as it
 * passes, with a short bright head and a fading trail. Still while the jaws are held still
 * (`gnash` 0, reduced motion).
 */
const SCAN_EVERY: f32 = 5.0;
const SCAN_TAKES: f32 = 1.8;
fn codeScan(p: vec3<f32>, reach: f32, time: f32) -> vec3<f32> {
    let into = fract(time / SCAN_EVERY) * SCAN_EVERY;
    let head = mix(-0.2, 1.25, clamp(into / SCAN_TAKES, 0.0, 1.0));
    let live = step(into, SCAN_TAKES + 0.6) * step(0.5, shaderUniforms.gnash);
    let behind = head - reach;
    let line = select(exp(behind * 60.0), exp(-behind * 7.0), behind > 0.0);
    // bits of code: cells that flip as the scan goes by, and rows through them
    let cell = floor(p * vec3<f32>(1.3, 1.3, 1.3));
    let bit = step(0.45, hash3(cell + floor(time * 2.5)));
    let rows = 0.65 + 0.35 * sin(p.y * 9.0);
    let glow = line * (0.35 + 0.65 * bit) * rows;
    let core = smoothstep(0.55, 1.0, line);
    return mix(vec3<f32>(1.0, 0.1, 0.07), vec3<f32>(1.0, 0.72, 0.55), core) * glow * 1.6 * live;
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let aboard = input.vKind > 63.5;
    let kind = select(input.vKind, input.vKind - 64.0, aboard);
    let inTrain = aboard || (kind > 14.5 && kind < 16.5) || (kind > 27.5 && kind < 30.5) || (kind > 31.5 && kind < 33.5);
    let seed = input.vSeed;
    let anger = streetAnger(input.vWorldPos);
    let calm = shaderUniforms.calmAccent.rgb;
    let angry = shaderUniforms.accent.rgb;
    let accent = mix(calm, angry, anger);
    // the hold a bay grows from (owner, 2026-12-13): the city's own wall burning away round it, charred
    // through, embers waking where the char is thin, and a wash of heat running out from the bay.
    // `vAlong` is 0 at the bay and 1 at the edge of the burn
    if (isMaterial(kind, CINDER) && anger > 0.5) {
        let rim = edgeMask(input.vLocalPos, 0.08);
        let fade = 1.0 - smoothstep(0.55, 1.0, input.vAlong);
        let burning = emberOf(input.vWorldPos, input.vAlong, seed, time, rim) * fade;
        return vec4<f32>(applyFog(charBody(input.vWorldPos, n) + burning, input.fFogDistance * 0.4), 1.0);
    }
    // what the Watcher grows: tentacles, lashes, what comes up out of a hole. One skin, char and flesh,
    // lit by the wash running up it (no outlines)
    if (isMaterial(kind, TENDRIL) || isMaterial(kind, LASH) || isMaterial(kind, GRASP) || isMaterial(kind, FEELER)) {
        let rim = edgeMask(input.vLocalPos, 0.06);
        let skin = skinOf(input.vWorldPos, n, input.vAlong, seed, time, rim);
        let crest = swellLight(input.vAlong, input.vWorldPos, seed, time);
        let grown = skin * (0.7 + 0.8 * crest) * (0.6 + 0.4 * max(n.y, abs(n.x)));
        return vec4<f32>(applyFog(grown * mix(0.6, 1.0, anger), input.fFogDistance * 0.3), 1.0);
    }
    // what comes out of that dark: deep char, a little ember waking in it
    if (isMaterial(kind, GLOOM)) {
        let rim = edgeMask(input.vLocalPos, 0.09);
        let wake = emberOf(input.vWorldPos, input.vAlong, seed, time, rim) * (0.4 + 0.6 * swellLight(input.vAlong, input.vWorldPos, seed, time));
        return vec4<f32>(applyFog(charBody(input.vWorldPos, n) * 0.5 + wake, input.fFogDistance * 0.25), 1.0);
    }
    // an eye of a mouth: a lit iris ringed in dark with a black slit, closing now and then. Its
    // cube's ring part (see below) says which: 0 the iris, 1 the slit
    if (isMaterial(kind, EYE)) {
        let part = floor(fract(input.vSeed * 16.0) * 3.0);
        let slit = part > 0.5 && part < 1.5;
        let lid = part > 1.5;
        let edge = edgeMask(input.vLocalPos, 0.1);
        let blink = smoothstep(0.0, 0.03, fract((time + fract(seed * 7.31) * 9.0) / 7.0)) * (1.0 - smoothstep(0.05, 0.08, fract((time + fract(seed * 7.31) * 9.0) / 7.0)));
        let open = 1.0 - blink;
        let molten = EMBER_HOT * (0.5 + 0.5 * noise3(input.vWorldPos * 0.9 + vec3<f32>(0.0, time * 0.5, 0.0))) * (0.6 + edge * 0.9);
        // plainly an eye (owner, 2026-12-27): a pale bone-white ball (`lid`), a blood-red iris inside it, a black upright slit
        let white = vec3<f32>(0.78, 0.72, 0.62) * (0.8 + 0.2 * edge) * mix(0.15, 1.0, open);
        let red = vec3<f32>(0.85, 0.07, 0.05) * (0.9 + 0.3 * noise3(input.vWorldPos * 0.9 + vec3<f32>(0.0, time * 0.3, 0.0))) * open;
        let seen = select(red + charBody(input.vWorldPos, n) * 0.3, vec3<f32>(0.01, 0.0, 0.0), slit);
        return vec4<f32>(applyFog(select(seen, white, lid), input.fFogDistance * 0.3), 1.0);
    }
    // which ring of a mouth (`seedOf` in `mouth.ts`): each deeper one darker, so they read apart
    let ringOf = floor(fract(input.vSeed * 16.0) * 3.0);
    let sunk = 1.0 - 0.28 * ringOf;
    // a mouth, as the Watcher's face is drawn: its skin, char and flesh; each ring a little darker
    // than the one outside it. The gum is bruise-dark and raw red where it holds a tooth, so the
    // teeth stand out of it
    if (isMaterial(kind, GUM)) {
        let edge = edgeMask(input.vLocalPos, 0.08);
        let raw = BLOOD * 0.22 * (1.0 - smoothstep(0.0, 0.8, input.vAlong)) * (0.6 + 0.4 * sin(time * 2.4 + seed * 60.0));
        let gum = skinOf(input.vWorldPos, n, input.vAlong, seed, time, edge) * GUM_GAIN * sunk + raw;
        let reach = (ringOf + input.vAlong * 0.28) / 3.0;
        return vec4<f32>(gum + codeScan(input.vWorldPos, reach, time) * 0.5, 1.0);
    }
    // its teeth, clear against the gum: bone, pale and cold along their length, stained dark red at
    // the root, a blood point at the tip; each ring a little less bright than the one outside it. A
    // code scan runs in over them now and then (`codeScan`)
    if (isMaterial(kind, TOOTH)) {
        let edge = edgeMask(input.vLocalPos, 0.1);
        let sun = normalize(vec3<f32>(-0.3, 1.0, -0.2));
        let lit = 0.45 + 0.55 * max(dot(n, sun), 0.0);
        let root = 1.0 - smoothstep(0.0, 0.3, input.vAlong);
        let bone = mix(FANG, FANG_TIP, smoothstep(0.5, 1.0, input.vAlong)) * lit * (1.0 - 0.3 * edge);
        let stained = mix(bone, vec3<f32>(0.3, 0.035, 0.03) + charBody(input.vWorldPos, n), root * 0.85);
        let point = BLOOD * smoothstep(0.88, 1.0, input.vAlong) * 0.5;
        let wake = emberOf(input.vWorldPos, input.vAlong, seed, time, edge) * 0.3;
        let reach = (ringOf + 0.3 + 0.7 * input.vAlong) / 3.0;
        let crest = vec3<f32>(1.0, 0.95, 0.85) * pow(max(n.y, 0.0), 3.0) * 0.35;
        let body = (stained * TOOTH_GAIN + crest + point + wake) * mix(sunk, 1.0, 0.7);
        return vec4<f32>(body + codeScan(input.vWorldPos, reach, time) * (0.6 + 0.8 * lit), 1.0);
    }
    // the eyes of one who looks at you and glitches back: bright yellow, never red; they take no light
    if (isMaterial(kind, WATCHEYES)) {
        return vec4<f32>(applyFog(vec3<f32>(1.0, 0.82, 0.08) * 3.2, input.fFogDistance * 0.25), 1.0);
    }
    if (isMaterial(kind, VOID)) {
        return vec4<f32>(applyFog(vec3<f32>(0.0), input.fFogDistance * 0.25), 1.0);
    }
    // the dark seam between cubes that makes the grid read
    let seam = edgeMask(input.vLocalPos, 0.06);
    // each building its own paint (steel, rust or brick), each cube a
    // whisper off it: still one surface, never noise
    let pick = fract(seed * 13.7);
    var concrete = STEEL * 0.12;
    if (pick > 0.17) { concrete = RUST * 0.3; }
    if (pick > 0.34) { concrete = BRICK * 0.4; }
    if (pick > 0.5) { concrete = RUST * 0.38; }
    if (pick > 0.67) { concrete = STEEL * 0.09; }
    if (pick > 0.84) { concrete = BRICK * 0.3; }
    let tone = 0.85 + 0.3 * fract(seed * 29.3);
    let grain = 0.94 + 0.12 * hash2(floor(input.vWorldPos.xz * 2.0) + floor(input.vWorldPos.y * 2.0));

    var base = concrete;
    var glow = vec3<f32>(0.0);
    if (isMaterial(kind, STONE)) { base = concrete * 1.9 + vec3<f32>(0.02); }
    // the pavement underfoot (stone, low, facing up): dark, cool and matte, never the warm tint that shone gold under the lamps (owner, 2026-12-26)
    let walked = isMaterial(kind, STONE) && n.y > 0.5 && input.vWorldPos.y < 8.0;
    if (walked) { base = vec3<f32>(0.05, 0.055, 0.07) * (0.9 + 0.2 * grain); }
    if (isMaterial(kind, GLASS)) { base = vec3<f32>(0.03, 0.05, 0.08); }
    if (isMaterial(kind, METAL)) { base = vec3<f32>(0.22, 0.24, 0.27); }
    if (isMaterial(kind, TRIM)) { base = vec3<f32>(0.06, 0.06, 0.07); }
    // roofs: wet slate, rust or old red tile
    if (isMaterial(kind, ROOF)) {
        let tile = fract(seed * 19.9);
        base = STEEL * 0.1;
        if (tile > 0.4) { base = BRICK * 0.3; }
        if (tile > 0.7) { base = vec3<f32>(0.18, 0.04, 0.05); }
    }
    if (isMaterial(kind, AWNING)) {
        // its building's colour: rust, steel or brick, faded
        let pick = fract(seed * 3.7);
        base = select(select(RUST, STEEL * 0.3, pick < 0.66), BRICK, pick < 0.33);
        base = mix(base, vec3<f32>(0.3, 0.04, 0.05), anger);
    }
    if (isMaterial(kind, WARM)) {
        base = vec3<f32>(0.05);
        // a lived-in light, the odd one flickering; red once the change has come
        let flicker = select(1.0, 0.6 + 0.4 * step(0.3, fract(sin(time * 3.0 + seed * 91.0) * 43.1)), fract(seed * 71.3) > 0.97);
        // mostly lamp-warm; here and there a whiter room
        let room = hash3(floor(input.vWorldPos / 3.0) + vec3<f32>(5.0));
        var lamp = vec3<f32>(1.0, 0.55, 0.18);
        if (room > 0.7) { lamp = LAMP; }
        if (room > 0.9) { lamp = SODIUM; }
        // indoors the lit things are the arcade's amber or magenta
        if (shaderUniforms.clear > 0.5) { lamp = select(ARC_AMBER, ARC_PINK, room > 0.5); }
        glow = mix(lamp, vec3<f32>(1.0, 0.1, 0.08), anger) * 1.25 * flicker;
    }
    if (isMaterial(kind, COOL)) {
        base = vec3<f32>(0.05);
        glow = mix(select(LAMP * 1.1, ARC_CYAN, shaderUniforms.clear > 0.5), BLOOD, anger) * 1.05;
    }
    if (isMaterial(kind, SCREEN)) {
        base = vec3<f32>(0.08);
        glow = mix(select(LAMP * 1.2, ARC_CYAN * 1.1, shaderUniforms.clear > 0.5), CRIMSON, anger) * 1.4;
    }
    if (isMaterial(kind, NEON)) {
        // each building's tubes warm: sodium, ember or white; red once turned
        base = vec3<f32>(0.05);
        let hue = fract(seed * 5.3);
        var tube = SODIUM;
        if (hue > 0.3) { tube = EMBER; }
        if (hue > 0.55) { tube = LAMP * 1.3; }
        if (hue > 0.8) { tube = SODIUM * 1.2; }
        // indoors (the arcade) the tubes take the arcade's four, by the cube's own seed
        if (shaderUniforms.clear > 0.5) {
            tube = ARC_CYAN;
            if (hue > 0.25) { tube = ARC_PINK; }
            if (hue > 0.5) { tube = ARC_VIOLET; }
            if (hue > 0.75) { tube = ARC_AMBER; }
        }
        glow = mix(tube, angry, anger) * 2.6;
    }
    if (isMaterial(kind, LANTERN)) {
        base = vec3<f32>(0.06, 0.03, 0.02);
        // the change puts them out one by one: each has its own moment
        let gone = step(0.15 + 0.8 * fract(seed * 37.1), anger);
        // lit from inside: a white-hot filament at the heart of each face, warm paper round it, and
        // a slow gutter of the flame, each lantern out of step with the rest
        let heart = 1.0 - smoothstep(0.05, 0.5, length(input.vLocalPos * (1.0 - abs(n))));
        let gutter = 0.88 + 0.12 * sin(time * 5.0 + seed * 61.0) * sin(time * 2.3 + seed * 17.0);
        let flame = mix(vec3<f32>(1.0, 0.5, 0.18), vec3<f32>(1.0, 0.9, 0.62), heart);
        glow = flame * (2.4 + 1.6 * heart) * gutter * (1.0 - gone);
    }

    // the train: brushed silver, its doors and stripe the line's green, blue moquette on the
    // benches, chrome; dark glass and gear
    if (isMaterial(kind, TRAIN)) { base = vec3<f32>(0.34, 0.36, 0.4); }
    if (isMaterial(kind, TRAINDOOR)) { base = vec3<f32>(0.2, 0.42, 0.1); }
    if (isMaterial(kind, TRAINSTRIPE)) {
        base = vec3<f32>(0.16, 0.44, 0.06);
        glow = mix(vec3<f32>(0.35, 0.9, 0.2), vec3<f32>(0.9, 0.1, 0.1), anger) * 0.25;
    }
    if (isMaterial(kind, TRAINDARK)) { base = vec3<f32>(0.025, 0.03, 0.04); }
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
        glow = OUR_LIGHT * 0.35;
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
        glow = mix(OUR_LIGHT * 0.8, OUR_LIGHT, swirl * swirl * 0.6) * 2.0;
    }
    if (isMaterial(kind, TAILLIGHT)) {
        base = vec3<f32>(0.04, 0.0, 0.0);
        glow = vec3<f32>(1.0, 0.07, 0.04) * 2.2;
    }
    // the paved ground: setts of a few colours, and every so often a lamp's pool of light
    if (isMaterial(kind, GROUND)) {
        let p = input.vWorldPos.xz;
        let mottle = noise3(vec3<f32>(p * 0.07, 4.2));
        base = mix(vec3<f32>(0.035, 0.05, 0.11), vec3<f32>(0.11, 0.045, 0.09), smoothstep(0.35, 0.65, mottle));
        base *= 0.8 + 0.4 * hash2(floor(p / 1.5));
        let block = floor(p / 17.0);
        let spot = (vec2<f32>(hash2(block), hash2(block.yx + 3.1)) * 0.6 + 0.2 + block) * 17.0;
        let which = hash2(block + 9.7);
        // never a gold pool on the ground (owner, 2026-12-27): steel, cyan or magenta
        var pool = vec3<f32>(0.5, 0.6, 0.78);
        if (which > 0.4) { pool = vec3<f32>(0.15, 0.8, 1.0); }
        if (which > 0.7) { pool = vec3<f32>(1.0, 0.2, 0.75); }
        glow = mix(pool, angry, anger) * exp(-dot(p - spot, p - spot) / 16.0) * 0.55;
    }
    // circuit board: in each square of it a copper trace running one way, the other, or across
    // the corner, a via at some, and light running along them
    if (isMaterial(kind, BOARD)) {
        let p = select(vec2<f32>(input.vWorldPos.x + input.vWorldPos.z, input.vWorldPos.y), input.vWorldPos.xz, n.y > 0.5);
        let square = floor(p / 7.5);
        let q = p / 7.5 - square;
        let way = hash2(square + 1.3);
        var off = abs(fract(q.y * 3.0) - 0.5);
        var run = p.x;
        if (way > 0.4) { off = abs(fract(q.x * 3.0) - 0.5); run = p.y; }
        if (way > 0.75) { off = abs(fract((q.x + q.y) * 2.0) - 0.5); run = p.x - p.y; }
        let trace = 1.0 - smoothstep(0.07, 0.13, off);
        let via = 1.0 - smoothstep(0.07, 0.1, length(q - 0.5)) ;
        let copper = max(trace, via * step(0.7, hash2(square + 4.4)));
        let pulse = pow(0.5 + 0.5 * sin(run * 0.35 - time * 5.0 + way * 40.0), 12.0);
        base = mix(vec3<f32>(0.006, 0.055, 0.045), vec3<f32>(0.07, 0.17, 0.1), copper);
        glow = mix(select(vec3<f32>(0.1, 1.0, 0.65), vec3<f32>(0.2, 0.75, 1.0), way > 0.5), angry, anger) * copper * (0.07 + pulse * 1.3);
    }
    if (isMaterial(kind, CHIP)) {
        base = vec3<f32>(0.014, 0.016, 0.022) + vec3<f32>(0.012) * step(0.85, fract(input.vWorldPos.y * 0.67));
    }
    if (isMaterial(kind, GOLD)) {
        base = vec3<f32>(0.62, 0.4, 0.09);
        glow = vec3<f32>(1.0, 0.66, 0.2) * (0.12 + 0.25 * pow(0.5 + 0.5 * sin(input.vWorldPos.x * 0.3 + input.vWorldPos.z * 0.3 - time * 2.0), 8.0));
    }
    // on the clock: dark until its turn in the cycle comes round, by its seed
    if (isMaterial(kind, CLOCK)) {
        let since = fract(time * 0.7 - seed);
        base = vec3<f32>(0.02, 0.03, 0.04);
        glow = mix(vec3<f32>(0.3, 0.95, 1.0), angry, anger) * (0.06 + 2.2 * exp(-since * 11.0));
    }
    // the espresso bar: each of its surfaces holds a little of its own lamplight, until the change
    let lamplit = vec3<f32>(1.0, 0.62, 0.3) * (1.0 - anger);
    if (isMaterial(kind, WOOD)) {
        base = vec3<f32>(0.16, 0.062, 0.022) * (0.75 + 0.5 * hash3(floor(input.vWorldPos * vec3<f32>(4.0, 0.7, 4.0))));
        glow = base * lamplit * 0.45;
    }
    if (isMaterial(kind, MARBLE)) {
        let p = input.vWorldPos;
        let vein = smoothstep(0.82, 1.0, sin(p.x * 2.3 + p.y * 3.1 + p.z * 1.7 + 2.0 * noise3(p * 1.4)));
        base = mix(vec3<f32>(0.62, 0.57, 0.49), vec3<f32>(0.22, 0.2, 0.19), vein);
        glow = base * lamplit * 0.22;
    }
    if (isMaterial(kind, BRASS)) {
        base = vec3<f32>(0.6, 0.36, 0.08);
        let gleam = pow(0.5 + 0.5 * sin(input.vWorldPos.y * 4.0 + (input.vWorldPos.x + input.vWorldPos.z) * 1.3), 6.0);
        glow = base * lamplit * (0.4 + 0.9 * gleam);
    }
    if (isMaterial(kind, CANVAS)) {
        base = mix(vec3<f32>(0.012, 0.17, 0.075), vec3<f32>(0.3, 0.04, 0.05), anger);
        glow = base * lamplit * 0.3;
    }
    if (isMaterial(kind, AMBER)) {
        base = vec3<f32>(0.06, 0.03, 0.01);
        glow = mix(vec3<f32>(1.0, 0.6, 0.2), vec3<f32>(1.0, 0.1, 0.08), anger) * 1.7;
    }
    // the eyes: shut, then open a while (with a blink in it), each pair in its own time, so
    // some pair is nearly always on you; a sickly pale until the change, then wide and red
    if (isMaterial(kind, WATCHING)) {
        let cycle = fract(time * 0.11 + seed * 3.0);
        let open = step(cycle, 0.45) * (1.0 - step(0.18, cycle) * step(cycle, 0.2));
        let lit = mix(vec3<f32>(0.65, 0.95, 0.5) * open * 2.0, vec3<f32>(1.0, 0.04, 0.03) * 3.0, anger);
        return vec4<f32>(applyFog(lit, input.fFogDistance * 0.25), 1.0);
    }
    // trees: leaf green, or one in three in blossom
    if (isMaterial(kind, LEAF)) {
        base = select(vec3<f32>(0.02, 0.2, 0.09), vec3<f32>(0.75, 0.2, 0.4), fract(seed * 7.7) > 0.66);
        base *= 0.75 + 0.5 * hash3(floor(input.vWorldPos));
        glow = base * 0.12;
    }
    // an advert: two of its colours rolling into one another, rings opening, bars running
    if (isMaterial(kind, BILLBOARD)) {
        let p = input.vWorldPos;
        let across = p.x * 0.7 + p.z * 0.7;
        let one = 0.5 + 0.5 * cos(vec3<f32>(0.0, 2.1, 4.2) + seed * 40.0);
        let two = 0.5 + 0.5 * cos(vec3<f32>(0.0, 2.1, 4.2) + seed * 40.0 + 2.6);
        let roll = 0.5 + 0.5 * sin(p.y * 0.8 + across * 0.35 - time * 1.7 + seed * 20.0);
        let ring = smoothstep(0.7, 0.95, sin(length(vec2<f32>(fract(across / 9.0) - 0.5, fract(p.y / 6.0) - 0.5)) * 26.0 - time * 4.0));
        let bar = step(0.55, fract(across * 0.5 - time * 0.8)) * step(0.75, fract(p.y * 0.6));
        base = vec3<f32>(0.01);
        glow = mix(mix(one, two, roll), angry, anger) * (0.75 + ring * 0.8) + vec3<f32>(bar);
    }

    // the city lives: some windows go out and come on again, each in its own time
    if ((isMaterial(kind, WARM) || isMaterial(kind, COOL)) && !inTrain) {
        let room = hash3(floor(input.vWorldPos / 3.0));
        if (room < 0.4) {
            let turn = floor(time * (0.1 + room * 0.3) + room * 31.0);
            glow *= select(0.1, 1.0, fract(sin(turn * 12.9 + room * 78.2) * 43758.5) > 0.4);
        }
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
    // a dark, wet night while calm: the walls sink back and the lights carry it
    var col = base * tone * grain * lit * mix(0.58, 1.0, anger);
    // the night is coloured: a blue moon from one side, the signs' magenta from another and
    // their cyan from a third, so no two faces of a building are alike (gone once it turns)
    let moonSide = max(dot(n, vec3<f32>(0.9, 0.21, 0.37)), 0.0);
    let rose = max(dot(n, vec3<f32>(-0.55, 0.1, 0.83)), 0.0);
    let teal = max(dot(n, vec3<f32>(-0.45, 0.1, -0.89)), 0.0);
    let night = vec3<f32>(0.25, 0.45, 1.0) * moonSide * 0.5 + vec3<f32>(1.0, 0.15, 0.6) * rose * 0.34
        + vec3<f32>(0.05, 0.85, 0.9) * teal * 0.34;
    col += (base * 0.85 + vec3<f32>(0.01)) * night * 0.65 * (1.0 - anger);
    // a district may give up some of the moon and sky for its mood (never once the change has come)
    let dim = shaderUniforms.dim * (1.0 - anger);
    col *= 1.0 - dim;
    // the red travels: a hot rim on the ripple from the mouth as it passes
    col += vec3<f32>(1.0, 0.12, 0.05) * aliveCrest(input.vWorldPos) * 0.7;
    // the ground and an advert's face have no seams: paving, not a board of squares
    let smoothed = isMaterial(kind, GROUND) || isMaterial(kind, BILLBOARD);
    col *= 1.0 - seam * select(select(0.7, 0.15, road), 0.0, smoothed);
    // the ground we walk on (owner, 2026-12-13): the old ground's look, a dark tile lit along its
    // edges with a light carried across it, the old tiles themselves taken out where a deck is
    if ((isMaterial(kind, STONE) || isMaterial(kind, GROUND)) && n.y > 0.5 && input.vWorldPos.y < 8.0 && anger > 0.0) {
        let q = input.vWorldPos.xz;
        let carried = pow(0.5 + 0.5 * sin((q.x + q.y) * 0.3 - time * 1.1), 6.0);
        let way = LAMP * 1.6 * (0.05 + seam * 0.5 + 0.45 * carried);
        col = mix(col, way * 0.8, 0.8 * anger);
    }
    // wet roofs hold a little of the sky (the pavement stays matte)
    if (n.y > 0.5 && !inTrain && isMaterial(kind, ROOF)) {
        let view = normalize(shaderSystem.cameraPosition - input.vWorldPos);
        let aslant = pow(1.0 - max(view.y, 0.0), 3.0);
        let wet = noise3(vec3<f32>(input.vWorldPos.xz * 0.12, 8.0));
        col += vec3<f32>(0.08, 0.14, 0.34) * aslant * smoothstep(0.35, 0.7, wet) * (1.0 - anger) * (1.0 - seam);
    }
    // the street's colour washes the lower walls, the calm cyan or the angry red
    let wash = exp(-max(input.vWorldPos.y, 0.0) * 0.07) * select(0.06, 0.015, road);
    col += accent * wash * (1.0 - seam);
    // light swells through each building, gently, along its edges
    col += accent * seam * select(0.05, 0.0, smoothed) * swellLight(input.vAlong, input.vWorldPos, seed, time);
    col += glow * (1.0 - seam * select(0.6, 0.0, smoothed));
    // glass: one smooth sheet, dark within, holding the night sky and the city's lights, more of
    // them the more it is seen aslant; the lights slide over it as you go by
    if (isMaterial(kind, GLASS)) {
        let view = normalize(shaderSystem.cameraPosition - input.vWorldPos);
        let fresnel = 0.06 + 0.94 * pow(1.0 - max(dot(n, view), 0.0), 3.0);
        let mirrored = reflect(-view, n);
        let sky = mix(vec3<f32>(0.09, 0.17, 0.3), vec3<f32>(0.015, 0.03, 0.08), clamp(mirrored.y * 1.6, 0.0, 1.0));
        let lights = noise3(mirrored * vec3<f32>(7.0, 16.0, 7.0) + input.vWorldPos * 0.05);
        let hue = mix(vec3<f32>(0.25, 0.85, 1.0), vec3<f32>(1.0, 0.45, 0.65), noise3(mirrored * 3.0 + seed));
        let sheen = pow(0.5 + 0.5 * sin((input.vWorldPos.x + input.vWorldPos.z) * 0.22 + input.vWorldPos.y * 0.35), 12.0);
        col = vec3<f32>(0.006, 0.012, 0.022) + glow
            + sky * (0.45 + fresnel * 1.8)
            + mix(hue, angry, anger) * smoothstep(0.68, 0.92, lights) * (0.12 + fresnel * 0.7)
            + vec3<f32>(0.35, 0.55, 0.75) * sheen * 0.09;
    }
    // in the train, the light of what goes by comes through the windows and sweeps the car:
    // warm lamps, now and then a sign's cyan or magenta
    if (inTrain) {
        let u = streetAt(input.vWorldPos).y;
        let lamp = floor(u / LINE_LAMPS + 0.5);
        let off = u - lamp * LINE_LAMPS;
        let pick = fract(sin(lamp * 91.7) * 43758.5453);
        var passing = vec3<f32>(1.0, 0.6, 0.25);
        if (pick > 0.55) { passing = vec3<f32>(0.2, 0.8, 1.0); }
        if (pick > 0.8) { passing = vec3<f32>(1.0, 0.2, 0.7); }
        let sweep = exp(-off * off / 38.0);
        col += passing * sweep * (0.035 + base * 0.45) * (1.0 - seam * 0.5);
    }
    // the green portal's light on everything round it, falling off with distance
    let riftLight = shaderUniforms.glow;
    if (riftLight.w > 0.0) {
        let toward = riftLight.xyz - input.vWorldPos;
        let far = length(toward);
        let facing = max(dot(n, toward / max(far, 0.001)), 0.0) * 0.8 + 0.2;
        col += OUR_LIGHT * riftLight.w * facing * (0.35 + base * 4.0) * 220.0 / (far * far + 120.0);
    }

    // and its own lights falling on it: on faces turned to them, and a wet gleam on metal
    if (shaderUniforms.dim > 0.0) {
        for (var i = 0u; i < LAMP_COUNT; i++) {
            let lamp = lampLights[i * 2u];
            let toward = lamp.xyz - input.vWorldPos;
            let far = length(toward);
            if (far >= lamp.w) { continue; }
            let fall = 1.0 - far / lamp.w;
            let facing = max(dot(n, toward / max(far, 0.001)), 0.0) * 0.85 + 0.15;
            let wet = select(0.0, 0.17, isMaterial(kind, METAL) && n.y > 0.5);
            // the pavement and the paved ground take only a little of it, and take the gold out of it (owner, 2026-12-27: no shiny gold ground by the road)
            var shone = lampLights[i * 2u + 1u].rgb;
            if (walked || (isMaterial(kind, GROUND) && n.y > 0.5)) {
                shone = mix(shone, vec3<f32>(dot(shone, vec3<f32>(0.33))) * vec3<f32>(0.7, 0.85, 1.0), 0.8) * 0.3;
            }
            col += shone * fall * fall * (facing * (0.09 + base * 3.4) + wet) * (1.0 - seam * 0.5) * (1.0 - anger);
        }
    }

    // the front of the change burns along every edge as it passes
    col += vec3<f32>(1.0, 0.18, 0.3) * turnEdge(input.vWorldPos) * (0.08 + seam * 1.4);

    // people catch the street's neon on their sides, so they stand out from the walls
    if (kind > 16.5 && kind < 19.5 && !aboard) {
        col += accent * 0.12 * (1.0 - abs(n.y)) * (1.0 - seam * 0.5);
    }
    // those aboard are lit by the car's own warm lamps, so their clothes and faces show
    if (aboard) {
        col += base * vec3<f32>(0.75, 0.66, 0.55) * (1.0 - seam * 0.5);
    }

    // the build's front: each cube burns bright along its edges as it comes in, then cools
    col += vec3<f32>(0.45, 0.9, 1.0) * input.vBuilt * (0.3 + seam * 2.4);

    // overrun: a wave climbs, and where its crest is the surface reddens, the Watcher's colour
    let glitch = input.vGlitch;
    if (glitch > 0.0) {
        let red = vec3<f32>(0.9, 0.07, 0.1);
        col = mix(col, col * vec3<f32>(1.1, 0.4, 0.4) + red * (0.12 + seam * 0.9), clamp(glitch, 0.0, 1.0) * 0.75);
    }

    // under a roof (the arcade, `clear` 0.5 to 1): the air thins as the eyes come in; 0.5 is outside it
    let roofed = clamp((shaderUniforms.clear - 0.5) * 2.0, 0.0, 1.0);
    // riding through the tunnel: dark, but for the lamps going by the windows, a flash each
    let tunnelLight = shaderUniforms.tunnel;
    if (tunnelLight >= 0.0) {
        col *= mix(0.06, 2.0, tunnelLight);
    }
    // mist lying in the low places, thicker the further off, drifting
    if (!inTrain) {
        let drift = noise3(vec3<f32>(input.vWorldPos.xz * 0.025 + vec2<f32>(time * 0.05, time * 0.03), 8.1));
        let mist = exp(-max(input.vWorldPos.y, 0.0) / 10.0) * (1.0 - exp(-abs(input.fFogDistance) * 0.014)) * (0.25 + 0.75 * drift);
        col = mix(col, scene.vFogColor.rgb * 2.2, mist * 0.6 * (1.0 - roofed));
    }
    // the chase's alley: dark, but for what lights itself
    col *= alleyShade(input.vWorldPos);
    col = applyFog(col, input.fFogDistance * (1.0 - 0.95 * roofed));
    if (!inTrain && roofed < 0.5) {
        col = applyBanks(col, input.vWorldPos, input.position.xy);
    }
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
