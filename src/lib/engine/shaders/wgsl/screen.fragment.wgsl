#include<voxel-varyings>
#include<fog>

// What is on a screen, in coarse square pixels: a presenter talking over a caption, who stops,
// grins and turns its eyes on you; or, on an eye's screen, one great eye that follows you.

// how many pixels across a screen
const PIXELS: f32 = 30.0;

fn chance(v: f32) -> f32 {
    return fract(sin(v * 91.7) * 43758.5453);
}

// Whatever moves is moved a whole pixel at a time, and what fades fades in a few steps, so a
// pixel is one colour until it is another: nothing crawls along an edge, or blends within a pixel.
fn snap(v: f32) -> f32 {
    return floor(v * PIXELS * 0.5 + 0.5) / (PIXELS * 0.5);
}

fn steps(v: f32) -> f32 {
    return floor(v * 6.0 + 0.5) / 6.0;
}

fn oval(p: vec2<f32>, at: vec2<f32>, r: vec2<f32>) -> bool {
    return length((p - at) / r) < 1.0;
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let look = steps(input.vData.y);
    // once it goes wrong every screen on the street shows the same picture, flickering and
    // jumping in the same instants: one thing wearing them all
    let wrong = look > 0.0;
    let own = select(fract(input.vData.x), 0.37, wrong);
    let eyeOnly = input.vData.x >= 1.0 && !wrong;
    let anger = steps(input.vData.z);
    let tall = input.vData.w;
    // across and up from its middle, in halves of its shorter side, a pixel at a time
    let fit = min(tall, 1.0);
    let sheet = vec2<f32>(input.vLocalPos.z, input.vLocalPos.y * tall) * 2.0 / fit;
    // a tube's glass bulges: the picture is bowed out toward its corners (still cut into pixels)
    let bow = sheet / max(vec2<f32>(1.0, tall / fit), vec2<f32>(0.001));
    var raw = sheet * (1.0 + 0.05 * dot(bow, bow));
    // the same stutter on all of them: now and then the picture jumps sideways, a band of it
    // tears further, and for a frame it drops out
    let tick = floor(time * 11.0);
    let jump = step(0.55, chance(tick)) * look;
    let tear = step(0.8, chance(tick * 1.7 + 3.0)) * step(abs(fract(sheet.y * 0.35 + chance(tick + 5.0)) - 0.5), 0.12) * look;
    raw.x += (jump * (chance(tick + 9.0) - 0.5) * 0.5 + tear * 0.45);
    raw.y += jump * step(0.7, chance(tick + 2.0)) * 0.25;
    let dropout = step(0.93, chance(tick * 0.5 + 7.0)) * look;
    // how much of a pixel one screen pixel covers: the lines between them go before they shimmer
    let foot = fwidth(sheet.x * PIXELS * 0.5);
    let p = (floor(raw * PIXELS * 0.5) + 0.5) / (PIXELS * 0.5);
    // it stares straight out of the glass, whoever is looking
    let gaze = vec2<f32>(0.0);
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
            let at = vec2<f32>(snap(gaze.x * 0.35), snap(gaze.y * 0.2));
            if (length(p - at) < 0.36) { col = mix(vec3<f32>(0.75, 0.6, 0.1), vec3<f32>(1.0, 0.08, 0.03), anger) * 1.5; }
            if (oval(p, at + vec2<f32>(snap(gaze.x * 0.04), 0.0), vec2<f32>(0.07, 0.3))) { col = vec3<f32>(0.0); }
        } else if (abs(p.y) < lid + 0.1) {
            col = vec3<f32>(0.4, 0.02, 0.04);
        }
    } else {
        // behind them, their colour fading down, going red
        col = mix(hue * 0.45, vec3<f32>(0.35, 0.01, 0.02), max(anger, look * 0.8)) * (0.55 + 0.25 * p.y);
        // talking: a nod now and then; once it looks, dead still and nearer
        let calm = 1.0 - look;
        let sway = vec2<f32>(snap(sin(time * 0.9 + own * 20.0) * 0.05 * calm), snap(sin(time * 2.2 + own * 9.0) * 0.025 * calm));
        let q = (p - sway) / (1.0 + 0.22 * look);
        let skin = mix(mix(vec3<f32>(0.95, 0.7, 0.55), vec3<f32>(0.5, 0.31, 0.22), chance(own + 0.3)), vec3<f32>(0.75, 0.72, 0.7), look);
        let hair = mix(vec3<f32>(0.05, 0.03, 0.03), hue, step(0.55, chance(own + 0.7)));
        // shoulders, neck, hair behind, face, hair over the brow
        if (oval(q, vec2<f32>(0.0, -1.05), vec2<f32>(0.82, 0.55))) { col = hue.zxy * 0.3; }
        if (abs(q.x) < 0.14 && q.y < -0.2 && q.y > -0.62) { col = skin * 0.7; }
        if (oval(q, vec2<f32>(0.0, 0.24), vec2<f32>(0.52, 0.62))) { col = hair; }
        // it looks: the face goes long and gaunt
        if (oval(q, vec2<f32>(0.0, 0.12 - 0.04 * look), vec2<f32>(0.42 - 0.04 * look, 0.55 + 0.09 * look))) {
            col = skin * (0.85 + 0.2 * q.x) * (1.0 - 0.45 * look * smoothstep(-0.05, 0.3, q.y) * (1.0 - smoothstep(0.3, 0.45, q.y)));
            // hollow cheeks, lit from beneath in red
            col = mix(col, col * vec3<f32>(1.3, 0.7, 0.7) * (0.6 + 0.4 * smoothstep(-0.4, 0.1, q.y)), look * 0.6);
            if (q.y > 0.46 - 0.08 * sin(q.x * 9.0 + own * 30.0)) { col = hair; }
        }
        // the eyes: they blink and wander while it talks; then wide, black, their points on you
        let blink = step(fract(time * 0.31 + own * 11.0), 0.035) * calm;
        let wander = vec2<f32>(snap(sin(floor(time * 0.8 + own * 9.0) * 4.1) * 0.025 * calm + gaze.x * 0.065), snap(gaze.y * 0.05));
        for (var side = -1.0; side <= 1.0; side += 2.0) {
            let at = vec2<f32>(side * 0.17, 0.22);
            // the outer end of each is higher: an angry slant that comes as it looks
            let out = (q.x - at.x) * -side;
            let ey = q.y - at.y - out * 0.7 * look;
            let size = vec2<f32>(0.12 + 0.02 * look, 0.07 + 0.03 * look);
            if (oval(vec2<f32>(q.x, ey + at.y), at, size) && blink < 0.5) {
                col = mix(vec3<f32>(0.95), vec3<f32>(0.01, 0.0, 0.0), look);
                if (look < 0.5 && length(q - at - wander) < 0.055) { col = vec3<f32>(0.04, 0.05, 0.08); }
                // sunk in black, one small red slit that burns
                if (look >= 0.5) {
                    let slit = vec2<f32>(0.022, 0.05);
                    if (oval(vec2<f32>(q.x, ey + at.y), at + wander, slit * 1.9)) { col = vec3<f32>(0.35, 0.0, 0.01); }
                    if (oval(vec2<f32>(q.x, ey + at.y), at + wander, slit)) { col = mix(vec3<f32>(1.0, 0.75, 0.2), vec3<f32>(1.0, 0.05, 0.02), anger) * 1.8; }
                }
            }
            // a heavy brow over it, slanted the same way, and shadow underneath
            if (look >= 0.5) {
                if (abs(ey - 0.12) < 0.028 && abs(q.x - at.x) < 0.17) { col = hair * 0.5; }
                if (abs(ey + 0.1) < 0.035 && abs(q.x - at.x) < 0.14) { col *= 0.45; }
            }
        }
        // the mouth: opening and shutting on each syllable, with pauses between sentences
        let speaking = step(0.25, chance(floor(time * 0.7 + own * 13.0)));
        let open = chance(floor(time * 9.0) + own * 50.0) * speaking * 0.12 + 0.015;
        if (look < 0.5) {
            if (oval(q, vec2<f32>(0.0, -0.17), vec2<f32>(0.15, open))) { col = vec3<f32>(0.22, 0.03, 0.05); }
        } else {
            // a grin too wide for the face, upturned at the corners, full of long points
            let grin = -0.27 + q.x * q.x * 2.4;
            let d = q.y - grin;
            if (abs(q.x) < 0.4 && abs(d) < 0.09) {
                let tri = abs(fract(q.x * 10.0) - 0.5) * 2.0;
                let u = (d + 0.09) / 0.18;
                // fangs hang from above and rise from below, between each other
                let upper = u > 0.12 + tri * 0.88;
                let lower = u < 0.88 - abs(fract(q.x * 10.0 + 0.5) - 0.5) * 1.8;
                col = select(vec3<f32>(0.12, 0.0, 0.01), vec3<f32>(0.92, 0.88, 0.72), upper || lower);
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
    // a tube: each row of pixels has a dark gap under its scanline and a red, green, blue
    // mask across it, the edges fall off, and a bar of light rolls slowly down the glass
    let seam = fract(raw * PIXELS * 0.5);
    let near = 1.0 - smoothstep(0.25, 0.6, foot);
    let scan = 1.0 - 0.38 * smoothstep(0.55, 0.95, seam.y) * near;
    let tri = floor(seam.x * 3.0);
    let mask = mix(vec3<f32>(1.0), vec3<f32>(1.12, 0.92, 0.92) * select(select(vec3<f32>(1.0), vec3<f32>(0.82, 1.2, 0.82), tri == 1.0), vec3<f32>(0.85, 0.85, 1.2) * 1.1, tri == 2.0) * 0.9 + vec3<f32>(0.1), 0.35 * near);
    let roll = fract(time * 0.11 + own * 3.0);
    let gap = (fract(raw.y * 0.25 + 0.5) - roll) * 6.0;
    let bar = exp(-gap * gap) * 0.12;
    let hum = 1.0 + 0.03 * sin(floor(time * 30.0) * 7.0 + own * 5.0);
    let edge = vec2<f32>(input.vLocalPos.z, input.vLocalPos.y) * 2.0;
    let vignette = 1.0 - 0.45 * pow(max(abs(edge.x), abs(edge.y) * 0.9), 4.0);
    col = (col * scan * mask + vec3<f32>(bar) * near) * hum * vignette;
    // the glass: a little of the bright parts bleeds into the dark around
    col += col * col * 0.2;
    col = mix(col, col * vec3<f32>(0.2, 0.05, 0.05), dropout);
    // no channel clips: past a knee each rolls off toward a ceiling instead of flatlining at 1
    let over = max(col - vec3<f32>(0.7), vec3<f32>(0.0));
    col = min(col, vec3<f32>(0.7)) + vec3<f32>(0.28) * (vec3<f32>(1.0) - exp(-over * 3.5));
    // far off, a screen pixel covers several of these: settle to the screen's own average rather
    // than let a different one win each frame as the head moves (shimmer)
    col = mix(col, vec3<f32>(0.1, 0.09, 0.1) + col * 0.25, smoothstep(0.6, 1.6, foot));
    let frame = max(step(0.47, abs(input.vLocalPos.z)), step(0.475, abs(input.vLocalPos.y)));
    col = mix(col, vec3<f32>(0.015, 0.02, 0.028), frame);
    return vec4<f32>(applyFog(col, input.vFogDistance * 0.25), 1.0);
}
