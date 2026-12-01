#include<hash>
#include<palette>
#include<monolith>

fn wave(pIn: vec2<f32>, time: f32) -> f32 {
    var p = pIn;

    // LARGE SCALE DOMAIN WARP — bends coordinate space itself
    let warp = vec2<f32>(
        sin(p.y * 0.05 + time * 0.2),
        cos(p.x * 0.04 - time * 0.15)
    ) * 6.0;
    p += warp;

    // MULTI-LAYER WAVE FIELD
    var h = 0.0;
    // primary ocean motion
    h += sin(p.x * 0.15 + time) * cos(p.y * 0.15 + time * 0.7);
    // large slow wave
    h += sin((p.x + p.y) * 0.04 + time * 0.3);
    // directional sweep (travels toward +X, into the monolith)
    h += cos(p.x * 0.08 - time * 0.5);
    // radial field breakup
    h += sin(length(p) * 0.12 - time * 0.4);
    return h * 1.25;
}

/**
 * The cathedral's heartbeat as it travels out across the water: the same beat that climbs
 * its walls, leaving their foot as a ring.
 */
fn shorePulse(distanceOut: f32, time: f32) -> f32 {
    return heartbeat(time * 0.8 - distanceOut * 0.04) * exp(-max(distanceOut, 0.0) / 40.0);
}

/**
 * The voxel sea at `xz`: x = surface height; y = strength (0..1) of the surf running up
 * the cathedral's steps. Waves shorten as the bed rises, then pile up and wash over the
 * lower stairs before drawing back, and the cathedral's heartbeat lifts rings in return.
 */
fn oceanSurface(xz: vec2<f32>, time: f32) -> vec2<f32> {
    let offset = vec2<f32>(hash2(xz) - 0.5, hash2(xz.yx) - 0.5) * 1.5;
    let swell = wave(xz + offset, time);
    let shore = shoreDistance(xz);
    let crest = smoothstep(-1.0, 5.0, swell);

    var h = swell * mix(0.35, 1.0, smoothstep(5.0, 26.0, shore));
    // surf: strongest where the stair crosses the waterline
    // gentler than open surf: there are gates to keep clear
    let surf = exp(-max(shore - 7.0, 0.0) * 0.2) * 0.65;
    h += surf * (0.5 + crest * crest * 3.2);
    h += surf * crest * sin(time * 9.0 + hash2(floor(xz)) * 6.28318) * 0.45;
    h += shorePulse(shore, time) * smoothstep(3.0, 12.0, shore) * 1.1;
    // never over the thresholds, however hard it comes in
    h = min(h, 3.9 + max(shore - 7.0, 0.0) * 0.7);
    return vec2<f32>(h, crest);
}
