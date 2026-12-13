#include<voxel-varyings>
#include<hash>
#include<voxel>
#include<living-stone>
#include<fog>
#include<watcher-skin>

const TAU: f32 = 6.2831853;

// The face in the Watcher's skin (char, embers, flesh). `tint` is its light
// (the eye's own crimson; a drone's brightens as the hunt closes).
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let edge = edgeMask(input.vLocalPos, 0.08);
    let part = i32(input.vData.x + 0.5);
    let reach = input.vData.w;
    let seed = input.vData.z;
    let tint = shaderUniforms.tint;
    let p = input.vWorldPos;
    let n = normalize(input.vNormal);
    let dark = charBody(p, n);
    var col = dark;

    if (part == 0) {
        // a fang: char at its root, bone along it, an ember point (the gum and lip are `tint`); the
        // face's own light (dim on a patrol drone) scales it
        let along = input.vData.y;
        let toothLight = mix(mix(RUST, WARM_WHITE, smoothstep(0.0, 0.35, along)), EMBER, smoothstep(0.82, 1.0, along));
        col = dark + toothLight * (0.06 + edge * 0.5) * clamp(tint.r * 1.2, 0.3, 1.2) + emberOf(p, along, seed, time, edge) * 0.6;
    } else if (part == 1) {
        col = dark + tint * (0.25 + edge * 0.4) + emberOf(p, 0.5, seed, time, edge) * 0.4;
    } else if (part == 2) {
        col = tint * 0.35;
    } else if (part == 3) {
        col = mix(vec3<f32>(1.0, 0.32, 0.06), tint, 0.3) * (0.4 + edge * 0.8);
    } else if (part == 4) {
        col = charBody(p, n) * 0.4 + tint * edge * 0.3;
    } else {
        let pulse = heartbeat(time * 1.2 - input.vData.y * 0.9);
        col = skinOf(p, n, input.vData.y, seed, time, edge) * clamp(tint.r * 1.2, 0.4, 1.2) + tint * pulse * step(0.6, seed) * 0.3;
    }

    col = applyFogScaled(col, input.vFogDistance, 0.18);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
