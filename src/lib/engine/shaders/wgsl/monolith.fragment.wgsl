#include<shore-varyings>
#include<hash>
#include<voxel>
#include<living-stone>
#include<tide>
#include<door-light>
#include<storm>
#include<spotlights>
#include<fog>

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

/**
 * The face of the tower is a watching eye: concentric rings of segmented emitters
 * counter-rotating at different speeds, flickering in clusters as they process and
 * swept by a slow radar arm, around a round socket in which a slit-pupilled iris darts
 * about. `rose` = (facade x, centre y, centre z, radius); `uv` = (z, y) on the facade.
 */
fn opticalArray(uv: vec2<f32>, time: f32) -> vec4<f32> {
    let rose = shaderUniforms.rose;
    let rel = uv - vec2<f32>(rose.z, rose.y);
    let r = length(rel) / rose.w;
    if (r > 1.0) {
        return vec4<f32>(0.0);
    }
    let ang = atan2(rel.y, rel.x) / TAU + 0.5;

    // Segmented emitter rings.
    let ringF = r * 5.0;
    let band = floor(ringF);
    let inBand = fract(ringF);
    let ringMask = smoothstep(0.1, 0.16, inBand) * (1.0 - smoothstep(0.84, 0.9, inBand));
    let spin = select(-1.0, 1.0, fract(band * 0.5) < 0.25) * (0.03 + band * 0.025);
    let segments = 12.0 + band * 8.0;
    let segA = fract(ang + time * spin) * segments;
    let segMask = smoothstep(0.08, 0.16, fract(segA)) * (1.0 - smoothstep(0.84, 0.92, fract(segA)));
    let cluster = hash2(vec2<f32>(floor(segA / 3.0), band + floor(time * 1.3 + band * 0.37) * 7.1));
    let lit = select(0.12, 1.0, cluster > 0.45);
    let sweep = smoothstep(0.88, 1.0, fract(ang - time * 0.11));

    let lid = shaderUniforms.eyeLid;
    let stare = shaderUniforms.eyeStare;
    var col = CRIMSON * ringMask * segMask * lit * (0.5 + sweep * 2.2) * (0.3 + 0.7 * lid);

    // Black socket the iris moves within.
    let socket = 1.0 - smoothstep(0.6, 0.62, r);
    col = mix(col, vec3<f32>(0.006, 0.0, 0.002), socket);

    // Round iris: smooth ember shading with a dark limbal rim.
    let q = rel / rose.w;
    // it wanders until something draws its attention, and staring at you beats both
    let look = mix(gaze(time), shaderUniforms.eyeAim, shaderUniforms.eyeFocus);
    let p = q - look * (1.0 - stare);
    let d = length(p);
    let radius = 0.31 + 0.06 * stare;
    let iris = (1.0 - smoothstep(radius - 0.015, radius, d)) * socket;
    var flesh = mix(EMBER * 2.2, CRIMSON * 0.9, smoothstep(0.04, radius, d));
    flesh *= 1.0 - 0.8 * smoothstep(radius - 0.08, radius, d);
    col = mix(col, flesh, iris);

    // Vertical slit pupil that tightens and flares.
    let open = (0.045 + 0.025 * sin(time * 0.7) * sin(time * 1.9)) * (1.0 - 0.55 * stare);
    let slit = length(vec2<f32>(p.x / open, p.y / (radius * 0.86)));
    col = mix(col, vec3<f32>(0.0), (1.0 - smoothstep(0.9, 1.05, slit)) * socket);

    // A single wet glint.
    col += vec3<f32>(1.0, 0.85, 0.8) * (1.0 - smoothstep(0.018, 0.04, length(p - vec2<f32>(-0.1, 0.11)))) * iris;

    // Stone lids close over the socket from above and below.
    let opening = lid * sqrt(max(0.384 - q.x * q.x, 0.0)) * 1.04;
    let shut = step(opening, abs(q.y)) * socket * step(lid, 0.985);
    let seam = 1.0 - smoothstep(0.015, 0.07, abs(q.y) - opening);
    let course = 0.7 + 0.5 * hash2(floor(uv));
    col = mix(col, vec3<f32>(0.03, 0.016, 0.022) * course + CRIMSON * seam * 0.8, shut);

    // Hard bezel.
    col += CRIMSON * smoothstep(0.94, 0.97, r) * 0.9;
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

    // ---- wet black stone over living circuitry ----
    var col = livingStone(input.vLocalPos, n, id, time, 0.015, 0.25);
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let viewDir = normalize(shaderSystem.cameraPosition - input.vWorldPos);
    let spec = pow(max(dot(reflect(-sunDir, n), viewDir), 0.0), 40.0);
    col += vec3<f32>(0.5, 0.35, 0.4) * spec * 0.12;
    col -= edge * 0.01;
    // a pale lit edge, stronger with height, so the silhouette stands off the city behind
    col += vec3<f32>(0.6, 0.2, 0.22) * edge * (0.12 + 0.3 * smoothstep(6.0, 90.0, input.vWorldPos.y));
    // faces turning away from the viewer catch the storm's light: it draws the outline
    let turned = pow(1.0 - clamp(abs(dot(n, viewDir)), 0.0, 1.0), 2.0);
    col += vec3<f32>(0.2, 0.055, 0.075) * turned;

    // ---- veins: crimson columns that pulse upward with a heartbeat ----
    let vein = step(0.92, column) * side;
    let beat = heartbeat(time * 0.8 - cell.y * 0.03);
    col += CRIMSON * vein * (0.06 + beat * 1.5) * (0.5 + edge);

    // ---- slit windows: someone, or something, still working inside ----
    let slit = step(0.972, hash2(cell.xz * 1.7 + vec2<f32>(cell.y * 0.63, 4.0))) * side;
    if (slit > 0.5 && input.vWorldPos.y > 8.0 && abs(input.vLocalPos.y) < 0.36) {
        let flicker = 0.75 + 0.25 * sin(time * 2.0 + id * 20.0);
        col = mix(col, mix(CRIMSON, EMBER, id) * 1.4 * flicker, 0.8);
    }

    // ---- the face of the tower: the eye ----
    let rose = shaderUniforms.rose;
    if (n.x < -0.5 && abs(input.vWorldPos.x - rose.x) < 1.2) {
        let sensor = opticalArray(input.vWorldPos.zy, time);
        col = mix(col, sensor.rgb, sensor.a);
    }

    // ---- living stone: heaving voxels flush with blood-light ----
    col += CRIMSON * input.vData.w * (0.06 + edge * 0.35);

    // ---- the sea's mark: soaked, foaming stone that the tide keeps uncovering ----
    let above = input.vWorldPos.y - input.vTide.x;
    if (above < 3.4) {
        col = tideline(col, input.vWorldPos, n, viewDir, above, input.vTide.y, edge, time);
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
