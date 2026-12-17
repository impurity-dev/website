#include<shore-varyings>
#include<hash>
#include<voxel>
#include<living-stone>
#include<tide>
#include<door-light>
#include<storm>
#include<spotlights>
#include<fog>
#include<watcher-skin>

const TAU: f32 = 6.2831853;

/**
 * Where the eye is looking, in rose radii. It holds a gaze, then snaps to a new one in a
 * few frames (a saccade), trembling slightly while it stares.
 */
fn gaze(time: f32) -> vec2<f32> {
    let clock = time * 1.25 + sin(time * 0.9) * 0.45;
    let beatId = floor(clock);
    let prevLook = vec2<f32>(hash2(vec2<f32>(beatId - 1.0, 3.0)), hash2(vec2<f32>(beatId - 1.0, 11.0)));
    let nextLook = vec2<f32>(hash2(vec2<f32>(beatId, 3.0)), hash2(vec2<f32>(beatId, 11.0)));
    let look = mix(prevLook, nextLook, smoothstep(0.0, 0.09, fract(clock))) - vec2<f32>(0.5);
    let tremor = vec2<f32>(sin(time * 43.0), cos(time * 37.0)) * 0.006;
    return look * vec2<f32>(0.5, 0.34) + tremor;
}

// The Watcher's maw, as `engine/voxels/maw.ts` defines it (`MAW`, mirrored here and tested):
// rings of fangs rooted at `out`, reaching toward `in`, this many to a ring.
const MAW_WIDE: f32 = 0.35;
const MAW_THROAT: f32 = 0.34;
const MAW_IRIS: f32 = 0.2;
fn mawRing(i: i32) -> vec3<f32> {
    if (i == 0) { return vec3<f32>(1.0, 0.72, 24.0); }
    if (i == 1) { return vec3<f32>(0.72, 0.5, 18.0); }
    return vec3<f32>(0.5, 0.34, 14.0);
}

/** How far in a ring's tooth reaches at `turns` round (0..1), with the jaws `shut` (0 wide .. 1 shut). */
fn fangTip(i: i32, turns: f32, shut: f32) -> f32 {
    let ring = mawRing(i);
    let k = (turns + f32(i) / (ring.z * 3.0)) * ring.z;
    let tooth = 1.0 - abs(fract(k) * 2.0 - 1.0);
    return ring.x - (ring.x - ring.y) * tooth * (MAW_WIDE + (1.0 - MAW_WIDE) * shut);
}

/**
 * The face of the tower is the Watcher's maw: three rings of fangs round a deep throat with an eye
 * set in it as its pupil. Drawn in the Watcher's skin (`watcher-skin`), not as vector outlines:
 * dull bone teeth rooted in veined, swollen gum, a throat of dark blood that deepens toward the eye, a
 * bloodshot iris and its slit; no outlines and no yellow. The jaws
 * part on a stare and close as the lid does. `rose` = (facade x, centre y, centre z, radius);
 * `uv` = (z, y) on the facade.
 */
fn opticalArray(uv: vec2<f32>, time: f32) -> vec4<f32> {
    let rose = shaderUniforms.rose;
    let rel = uv - vec2<f32>(rose.z, rose.y);
    let r = length(rel) / rose.w;
    if (r > 1.0) {
        return vec4<f32>(0.0);
    }
    let turns = atan2(rel.y, rel.x) / TAU + 0.5;
    let lid = shaderUniforms.eyeLid;
    let stare = shaderUniforms.eyeStare;
    let shut = 1.0 - clamp(max(stare, lid * 0.5), 0.0, 1.0);
    let glow = 0.55 + 0.8 * stare;
    // a slow swell that passes round the teeth
    let sweep = smoothstep(0.85, 1.0, fract(turns - time * 0.11));

    var col = vec3<f32>(0.0);
    for (var i = 0; i < 3; i = i + 1) {
        let ring = mawRing(i);
        let tip = fangTip(i, turns, shut);
        // a tooth's flank is steep: widen its line by the slope (no derivatives here: this sits in a branch)
        let slope = (ring.x - ring.y) * (MAW_WIDE + (1.0 - MAW_WIDE) * shut) * 2.0 * ring.z;
        let width = 0.02 + slope * 0.003;
        let within = step(ring.y - 0.002, r) * step(r, ring.x);
        // the fang: solid from its root to its tip, flesh at the root, then a dull wet bone, a dark point
        let fang = within * step(tip, r);
        let down = clamp((ring.x - r) / max(ring.x - tip, 0.001), 0.0, 1.0);
        let sunk = 1.0 - 0.18 * f32(i);
        let p3 = vec3<f32>(uv.x, uv.y, f32(i) * 3.1);
        // gum: flesh with veins and a slow swell, between and under the teeth
        let gum = FLESH * 2.2 + veinsOf(p3, ring.x - r, f32(i) * 0.37, time, 0.0) * 0.5;
        // bone: dull, pinkish-grey, wetter at the root, charred at the point
        let bone = mix(vec3<f32>(0.2, 0.12, 0.11), vec3<f32>(0.08, 0.04, 0.035), smoothstep(0.3, 1.0, down));
        let tooth = mix(gum, bone, smoothstep(0.0, 0.25, down));
        col += (tooth + emberOf(p3, down, f32(i) * 0.37, time, 0.3) * 0.5) * fang * sunk;
        // between the teeth, the gum shows dark red where it is rooted
        col += gum * within * (1.0 - fang) * 0.5 * sunk;
        // the lip it is rooted in: a swollen band of flesh, wet
        col += (BLOOD * 0.08 + WET * 0.03) * exp(-abs(r - ring.x) * 38.0) * (0.7 + 0.5 * sweep) * glow * within;
    }

    // the throat: deep char that smoulders the nearer it is to the eye
    let throat = 1.0 - smoothstep(MAW_THROAT - 0.004, MAW_THROAT, r);
    let depth = 1.0 - clamp(r / MAW_THROAT, 0.0, 1.0);
    let smoulder = noise3(vec3<f32>(rel / rose.w * 7.0, time * 0.4));
    col = mix(col, FLESH * 0.6 + BLOOD * (0.03 + 0.28 * smoulder * smoulder) * depth * depth * (0.6 + 0.8 * glow), throat);

    // the eye: a ringed iris and a slit, wandering until something draws it, staring when it does
    let q = rel / rose.w;
    var look = mix(gaze(time), shaderUniforms.eyeAim, shaderUniforms.eyeFocus) * 0.4 * (1.0 - stare);
    let reach = length(look);
    look *= min(1.0, (MAW_THROAT - MAW_IRIS - 0.02) / max(reach, 0.0001));
    let p = q - look;
    let d = length(p);
    let radius = MAW_IRIS * (1.0 + 0.1 * stare);
    let iris = (1.0 - smoothstep(radius - 0.01, radius, d)) * throat;
    col = mix(col, BLOOD * 0.45 * (0.5 + 0.5 * glow), iris);
    // the iris is molten: embers moving in it, and a soft rim
    col += EMBER_DEEP * (0.3 + 0.9 * noise3(vec3<f32>(p / MAW_IRIS * 3.0, time * 0.6))) * (1.0 - smoothstep(0.0, 0.05, abs(d - radius))) * throat;
    let open = (0.04 + 0.02 * sin(time * 0.7) * sin(time * 1.9)) * (1.0 - 0.55 * stare);
    let slitD = length(vec2<f32>(p.x / open, p.y / (radius * 0.86)));
    col = mix(col, vec3<f32>(0.0), (1.0 - smoothstep(0.9, 1.05, slitD)) * iris);
    col += BLOOD * 0.9 * (1.0 - smoothstep(0.0, 0.25, abs(slitD - 1.05))) * iris * glow;
    return vec4<f32>(col, 1.0);
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.04);
    let cell = floor(input.vData.xyz + 0.5);
    let id = hash2(cell.xz + vec2<f32>(cell.y * 17.0, cell.y * 3.0));
    let column = hash2(vec2<f32>(cell.x * 3.1 + cell.z * 7.7, 9.0));
    let side = 1.0 - step(0.5, abs(n.y));
    // the metropolis has none of the necropolis's red: no veins, slits, cinders or maw
    let hot = shaderUniforms.necro;

    // ---- wet black stone over living circuitry ----
    var col = livingStone(input.vLocalPos, n, id, time, 0.015 * hot, 0.25 * hot);
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let viewDir = normalize(shaderSystem.cameraPosition - input.vWorldPos);
    let spec = pow(max(dot(reflect(-sunDir, n), viewDir), 0.0), 40.0);
    col += vec3<f32>(0.5, 0.35, 0.4) * spec * 0.12;
    col -= edge * 0.01;
    // a pale lit edge, stronger with height, so the silhouette stands off the city behind
    col += vec3<f32>(0.6, 0.2, 0.22) * hot * edge * (0.12 + 0.3 * smoothstep(6.0, 90.0, input.vWorldPos.y));
    // faces turning away from the viewer catch the storm's light: it draws the outline
    let turned = pow(1.0 - clamp(abs(dot(n, viewDir)), 0.0, 1.0), 2.0);
    col += vec3<f32>(0.2, 0.055, 0.075) * hot * turned;

    // ---- veins: crimson columns that pulse upward with a heartbeat ----
    let vein = step(0.92, column) * side;
    let beat = heartbeat(time * 0.8 - cell.y * 0.03);
    col += CRIMSON * hot * vein * (0.06 + beat * 1.5) * (0.5 + edge);

    // ---- slit windows: someone, or something, still working inside ----
    let slit = step(0.972, hash2(cell.xz * 1.7 + vec2<f32>(cell.y * 0.63, 4.0))) * side;
    if (hot > 0.5 && slit > 0.5 && input.vWorldPos.y > 8.0 && abs(input.vLocalPos.y) < 0.36) {
        let flicker = 0.75 + 0.25 * sin(time * 2.0 + id * 20.0);
        col = mix(col, mix(CRIMSON, EMBER, id) * 1.4 * flicker, 0.8);
    }

    // ---- the face of the tower: the eye ----
    let rose = shaderUniforms.rose;
    if (hot > 0.5 && n.x < -0.5 && abs(input.vWorldPos.x - rose.x) < 1.2) {
        let sensor = opticalArray(input.vWorldPos.zy, time);
        col = mix(col, sensor.rgb, sensor.a);
    }

    // ---- cinders: embers waking in the stone, the wash of heat climbing it ----
    col += emberOf(input.vWorldPos, input.vWorldPos.y * 0.012, id, time, edge) * hot * 0.55;

    // ---- living stone: heaving voxels flush with blood-light ----
    col += CRIMSON * hot * input.vData.w * (0.06 + edge * 0.35);

    // ---- the sea's mark: soaked, foaming stone that the tide keeps uncovering ----
    let above = input.vWorldPos.y - input.vTide.x;
    if (above < 3.4) {
        col = tideline(col, input.vWorldPos, n, viewDir, above, input.vTide.y, edge * hot, time);
    }
    // the doors light their own stairs
    if (input.vWorldPos.y < 7.0) {
        col += doorSpill(input.vWorldPos) * (max(n.y, 0.0) * 0.3 + edge * 0.35);
    }

    // ---- caught in a searchlight ----
    col += searchLight(input.vWorldPos) * (0.1 + max(n.y, 0.0) * 0.22 + edgeMask(input.vLocalPos, 0.06) * 0.7);

    // ---- lightning reveals the silhouette ----
    col += FLASH_COLOR * flashLight(input.vWorldPos) * (0.15 + edge * 0.8);

    // fogged less than its surroundings: it is the landmark everything else sits behind
    col = applyFogScaled(col, input.vFogDistance, 0.34);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
