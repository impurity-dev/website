#include<arms-varyings>
#include<voxel>
#include<hash>

// Lit on their own, whatever the place: a soft key from over the shoulder, the city's cyan and
// rose catching the sides, and the deck's green thrown on what is near it. Each cube's edges are
// shaded, so the voxels read. A cube just built burns the deck's green (`form.ts`), and what is
// lit from within waits for the deck to power on: up the arm, each lamp flickering as it takes.
const FORM_GREEN = vec3<f32>(0.15, 1.4, 0.7);
const LAMP_TAKES = 0.12;

/** How lit a lamp `along` the arm is, `power` into the deck's boot. */
fn lamp(along: f32, power: f32) -> f32 {
    if (power >= along + LAMP_TAKES) {
        return 1.0;
    }
    if (power < along) {
        return 0.06;
    }
    // just reached: it stutters on
    let since = (power - along) / LAMP_TAKES;
    let stutter = step(0.45, hash2(vec2<f32>(along * 91.0, floor(since * 9.0))));
    return mix(0.06, 1.0, since * stutter);
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.1);
    let base = input.vColour.rgb;
    let burn = FORM_GREEN * input.vBurn * (0.6 + 1.8 * edge);
    if (input.vColour.a > 1.5) {
        // a shot leaving the deck flares everything lit on it
        let lit = lamp(input.vAlong, shaderUniforms.power) * (1.0 + 2.5 * shaderUniforms.shot);
        return vec4<f32>(base * (1.15 - 0.45 * edge) * lit + burn, 1.0);
    }
    let open = 0.35 + 0.65 * input.vColour.a;
    let key = max(dot(n, normalize(vec3<f32>(0.35, 0.8, -0.5))), 0.0);
    let cyan = max(dot(n, normalize(vec3<f32>(-0.9, 0.15, 0.1))), 0.0);
    let rose = max(dot(n, normalize(vec3<f32>(0.9, -0.1, 0.25))), 0.0);
    var light = vec3<f32>(0.42, 0.45, 0.58) + vec3<f32>(1.35, 1.25, 1.15) * key;
    light += vec3<f32>(0.15, 0.75, 1.0) * cyan * cyan;
    light += vec3<f32>(1.0, 0.18, 0.5) * rose * rose;
    var colour = base * light * open;

    let view = normalize(-input.vView);
    colour += vec3<f32>(0.05, 0.09, 0.13) * pow(1.0 - max(dot(n, view), 0.0), 3.0) * open;
    colour *= 1.0 - 0.32 * edge;
    return vec4<f32>(mix(colour, FORM_GREEN * 0.5, input.vBurn * 0.6) + burn, 1.0);
}
