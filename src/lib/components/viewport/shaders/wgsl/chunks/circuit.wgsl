#include<hash>

// Procedural circuitry etched into every voxel face: traces, solder pads and data
// pulses racing along them. This is what makes a box read as part of a machine.

/** Face-plane coordinates (each in -0.5..0.5) for a unit cube's local position. */
fn faceUV(lp: vec3<f32>, n: vec3<f32>) -> vec2<f32> {
    if (abs(n.x) > 0.5) {
        return lp.zy;
    }
    if (abs(n.y) > 0.5) {
        return lp.xz;
    }
    return lp.xy;
}

/** x = trace/pad mask (0..1), y = data pulse travelling along the trace (0..1). */
fn circuit(lp: vec3<f32>, n: vec3<f32>, id: f32, time: f32) -> vec2<f32> {
    let g = (faceUV(lp, n) + 0.5) * 4.0;
    let cell = floor(g);
    let f = fract(g);
    let h = hash2(cell + vec2<f32>(id * 13.0, id * 7.0 + dot(n, vec3<f32>(1.0, 2.0, 3.0))));

    let horizontal = h > 0.5;
    let lineDist = select(abs(f.x - 0.5), abs(f.y - 0.5), horizontal);
    let present = step(0.3, fract(h * 7.31));
    let line = (1.0 - smoothstep(0.05, 0.1, lineDist)) * present;
    let pad = (1.0 - smoothstep(0.13, 0.19, length(f - 0.5))) * step(0.78, fract(h * 3.17));

    let along = select(g.y, g.x, horizontal);
    let pulse = smoothstep(0.8, 1.0, fract(along * 0.25 - time * 0.9 + id * 3.0)) * present;
    return vec2<f32>(max(line, pad), pulse);
}
