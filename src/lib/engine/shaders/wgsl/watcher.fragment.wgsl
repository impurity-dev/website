#include<voxel-varyings>
#include<hash>
#include<voxel>
#include<living-stone>
#include<fog>

const TAU: f32 = 6.2831853;

// The face as the tower's is drawn: dark cells with a lit edge, no flesh. `tint` is its light
// (the eye's own crimson; a drone's brightens as the hunt closes).
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let edge = edgeMask(input.vLocalPos, 0.08);
    let part = i32(input.vData.x + 0.5);
    let reach = input.vData.w;
    let seed = input.vData.z;
    let tint = shaderUniforms.tint;
    let dark = vec3<f32>(0.03, 0.004, 0.008);
    var col = dark;

    if (part == 0) {
        // a fang: rust at its root, bone along it, an ember point (the gum and lip are `tint`); the
        // face's own light (dim on a patrol drone) scales it
        let along = input.vData.y;
        let toothLight = mix(mix(RUST, WARM_WHITE, smoothstep(0.0, 0.35, along)), EMBER, smoothstep(0.82, 1.0, along));
        col = dark + toothLight * (0.06 + edge * 1.4) * clamp(tint.r * 1.2, 0.3, 1.2);
    } else if (part == 1) {
        col = dark + tint * edge * 0.6;
    } else if (part == 2) {
        col = tint * 0.35;
    } else if (part == 3) {
        col = mix(vec3<f32>(1.0, 0.32, 0.06), tint, 0.3) * (0.4 + edge * 1.2);
    } else if (part == 4) {
        col = vec3<f32>(0.0) + tint * edge * 0.5;
    } else {
        let pulse = heartbeat(time * 1.2 - input.vData.y * 0.9);
        col = dark + tint * (edge * 0.35 + pulse * step(0.6, seed) * 0.4);
    }

    col = applyFogScaled(col, input.vFogDistance, 0.18);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
