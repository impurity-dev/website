#include<hash>

// The world flying apart, block by block. Each block has a launch of its own (the nearest to
// the focus go first, and the rest follow in a wave) and a way of its own, and goes faster as
// it goes. Drawn in, the blocks stream into the focus (the door); thrown away, they fly off
// from it (the camera). They shrink to nothing as they go, so nothing is left behind.
struct Undone {
    pos: vec3<f32>,
    scale: f32,
};

fn undoneOf(p: vec3<f32>, focus: vec3<f32>, amount: f32, push: f32, time: f32, phase: f32) -> Undone {
    var out: Undone;
    out.pos = p;
    out.scale = 1.0;
    if (amount <= 0.0) {
        return out;
    }
    let rel = p - focus;
    let dist = length(rel.xz);
    let h = hash2(p.xz * 0.37 + vec2<f32>(p.y * 0.53, phase * 17.0));
    let h2 = hash2(p.zx * 0.91 + vec2<f32>(p.y * 0.17, h * 31.0));
    let h3 = hash2(vec2<f32>(h, h2) * 7.3 + vec2<f32>(phase));
    // the wave: nearest first, with every block a little before or after its neighbours
    let launch = clamp(dist * 0.0013, 0.0, 0.5) + h * 0.22;
    let t = clamp((amount * 1.7 - launch) / 0.5, 0.0, 1.0);
    if (t <= 0.0) {
        return out;
    }
    let away = normalize(rel + vec3<f32>(0.001, 0.001, 0.001));
    let wild = normalize(vec3<f32>(h - 0.5, h2 - 0.25, h3 - 0.5));
    // thrown away: a long fast flight, always faster. drawn in: a curve into the focus.
    let flight = away * 0.7 + wild * 0.6;
    let thrown = p + normalize(flight) * (t * t * (320.0 + 620.0 * h3));
    let curve = wild * sin(t * 3.14159) * (30.0 + 90.0 * h2);
    let drawn = mix(p, focus, t * t * t) + curve;
    out.pos = mix(drawn, thrown, push);
    // a block swells a little as it is flung, then is gone
    out.scale = (1.0 + 0.8 * sin(t * 3.14159)) * (1.0 - smoothstep(0.78, 1.0, t));
    return out;
}
