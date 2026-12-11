#include<voxel-varyings>
#include<fog>

// What is on a screen, in coarse square pixels: a presenter talking over a caption, who stops,
// grins and turns its eyes on you; or, on an eye's screen, one great eye that follows you.

// how many pixels across a screen
const PIXELS: f32 = 30.0;

fn chance(v: f32) -> f32 {
    return fract(sin(v * 91.7) * 43758.5453);
}

fn oval(p: vec2<f32>, at: vec2<f32>, r: vec2<f32>) -> bool {
    return length((p - at) / r) < 1.0;
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let own = fract(input.vData.x);
    let eyeOnly = input.vData.x >= 1.0;
    let look = input.vData.y;
    let anger = input.vData.z;
    let tall = input.vData.w;
    // across and up from its middle, in halves of its shorter side, a pixel at a time
    let fit = min(tall, 1.0);
    let raw = vec2<f32>(input.vLocalPos.z, input.vLocalPos.y * tall) * 2.0 / fit;
    let p = (floor(raw * PIXELS * 0.5) + 0.5) / (PIXELS * 0.5);
    let gaze = clamp(input.vNormal.xy * 1.6, vec2<f32>(-1.0), vec2<f32>(1.0)) * look;
    let hue = 0.5 + 0.5 * cos(vec3<f32>(0.0, 2.1, 4.2) + own * 40.0);
    var col = vec3<f32>(0.0);

    if (eyeOnly) {
        // one eye, filling it: lids, white veined red, an iris with a slit that comes after you
        let blink = step(fract(time * 0.23 + own * 7.0), 0.04);
        let lid = (1.0 - p.x * p.x / 0.9) * 0.55 * look * (1.0 - blink);
        col = vec3<f32>(0.03, 0.004, 0.008);
        if (abs(p.y) < lid) {
            let vein = step(0.72, chance(floor(atan2(p.y, p.x) * 11.0) + own)) * smoothstep(0.35, 0.8, length(p));
            col = mix(vec3<f32>(0.8, 0.75, 0.62), vec3<f32>(0.75, 0.04, 0.05), max(vein, anger * 0.45));
            let at = gaze * vec2<f32>(0.35, 0.2);
            if (length(p - at) < 0.36) { col = mix(vec3<f32>(0.75, 0.6, 0.1), vec3<f32>(1.0, 0.08, 0.03), anger) * 1.5; }
            if (oval(p, at + gaze * 0.04, vec2<f32>(0.07, 0.3))) { col = vec3<f32>(0.0); }
        } else if (abs(p.y) < lid + 0.1) {
            col = vec3<f32>(0.4, 0.02, 0.04);
        }
    } else {
        // behind them, their colour fading down, going red
        col = mix(hue * 0.45, vec3<f32>(0.35, 0.01, 0.02), anger) * (0.55 + 0.25 * p.y);
        // talking: a nod now and then; once it looks, dead still and nearer
        let calm = 1.0 - look;
        let sway = vec2<f32>(sin(time * 0.9 + own * 20.0) * 0.05, sin(time * 2.2 + own * 9.0) * 0.025) * calm;
        let q = (p - sway) / (1.0 + 0.22 * look);
        let skin = mix(mix(vec3<f32>(0.95, 0.7, 0.55), vec3<f32>(0.5, 0.31, 0.22), chance(own + 0.3)), vec3<f32>(0.75, 0.72, 0.7), look);
        let hair = mix(vec3<f32>(0.05, 0.03, 0.03), hue, step(0.55, chance(own + 0.7)));
        // shoulders, neck, hair behind, face, hair over the brow
        if (oval(q, vec2<f32>(0.0, -1.05), vec2<f32>(0.82, 0.55))) { col = hue.zxy * 0.3; }
        if (abs(q.x) < 0.14 && q.y < -0.2 && q.y > -0.62) { col = skin * 0.7; }
        if (oval(q, vec2<f32>(0.0, 0.24), vec2<f32>(0.52, 0.62))) { col = hair; }
        if (oval(q, vec2<f32>(0.0, 0.12), vec2<f32>(0.42, 0.55))) {
            col = skin * (0.85 + 0.2 * q.x);
            if (q.y > 0.46 - 0.08 * sin(q.x * 9.0 + own * 30.0)) { col = hair; }
        }
        // the eyes: they blink and wander while it talks; then wide, black, their points on you
        let blink = step(fract(time * 0.31 + own * 11.0), 0.035) * calm;
        let wander = vec2<f32>(sin(floor(time * 0.8 + own * 9.0) * 4.1) * 0.025, 0.0) * calm + gaze * vec2<f32>(0.065, 0.05);
        for (var side = -1.0; side <= 1.0; side += 2.0) {
            let at = vec2<f32>(side * 0.17, 0.22);
            let size = vec2<f32>(0.12 + 0.03 * look, 0.07 + 0.07 * look);
            if (oval(q, at, size) && blink < 0.5) {
                col = mix(vec3<f32>(0.95), vec3<f32>(0.02), look);
                if (length(q - at - wander) < 0.055) {
                    col = mix(vec3<f32>(0.04, 0.05, 0.08), mix(vec3<f32>(0.95, 1.0, 0.8), vec3<f32>(1.0, 0.1, 0.05), anger) * 2.0, look);
                }
            }
        }
        // the mouth: opening and shutting on each syllable, with pauses between sentences
        let speaking = step(0.25, chance(floor(time * 0.7 + own * 13.0)));
        let open = chance(floor(time * 9.0) + own * 50.0) * speaking * 0.12 + 0.015;
        if (look < 0.5) {
            if (oval(q, vec2<f32>(0.0, -0.17), vec2<f32>(0.15, open))) { col = vec3<f32>(0.22, 0.03, 0.05); }
        } else {
            // a grin too wide for the face, full of teeth
            let grin = -0.22 + q.x * q.x * 0.9;
            if (abs(q.x) < 0.36 && abs(q.y - grin) < 0.085) {
                col = select(vec3<f32>(0.1, 0.0, 0.01), vec3<f32>(0.92, 0.88, 0.72), fract(q.x * 11.0) > 0.28 && abs(q.y - grin) > 0.018);
            }
        }
        // the words under them, running on; they stop when it looks
        let low = 0.28 - tall / fit;
        if (p.y < low) {
            col = vec3<f32>(0.01, 0.012, 0.02);
            let letter = floor((p.x + floor(time * 4.0) * 0.07 * calm) * 13.0);
            if (abs(p.y - low + 0.13) < 0.06 && chance(letter + own) > 0.3) {
                col = mix(vec3<f32>(0.75, 0.95, 1.0), vec3<f32>(1.0, 0.15, 0.1), anger);
            }
        }
    }
    // lines across it, and now and then a row slips as the horror gets into it
    let row = floor(raw.y * PIXELS * 0.5);
    let slip = step(0.97 - 0.06 * anger, chance(row + floor(time * 8.0) * 3.1)) * look;
    col = mix(col, col.brg * 1.4, slip);
    let seam = fract(raw * PIXELS * 0.5);
    col *= 0.8 + 0.2 * step(0.14, seam.x) * step(0.14, seam.y);
    let frame = max(step(0.47, abs(input.vLocalPos.z)), step(0.475, abs(input.vLocalPos.y)));
    col = mix(col, vec3<f32>(0.015, 0.02, 0.028), frame);
    return vec4<f32>(applyFog(col, input.vFogDistance * 0.25), 1.0);
}
