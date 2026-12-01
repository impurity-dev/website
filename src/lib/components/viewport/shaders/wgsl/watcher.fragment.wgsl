#include<voxel-varyings>
#include<hash>
#include<voxel>
#include<living-stone>
#include<fog>

const TAU: f32 = 6.2831853;

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.06);
    let part = i32(input.vData.x + 0.5);
    let data = input.vData.y;
    let seed = input.vData.z;
    let stone = livingStone(input.vLocalPos, n, seed, time, 0.01, 0.2);
    var col = stone;

    if (part == 0) {
        // segmented emitters, flickering in clusters as it processes
        let segment = floor((input.vData.w / TAU + 0.5) * 28.0);
        let lit = step(0.4, hash2(vec2<f32>(segment, floor(time * 3.0))));
        col = stone + CRIMSON * (0.18 + lit * 1.1) * (0.6 + edge);
    } else if (part == 1) {
        col = vec3<f32>(0.006, 0.0, 0.002) + CRIMSON * edge * 0.03;
    } else if (part == 2) {
        var flesh = mix(EMBER * 2.4, CRIMSON * 1.1, smoothstep(0.04, 0.32, data));
        flesh *= 1.0 - 0.75 * smoothstep(0.25, 0.34, data);
        col = flesh * (1.0 - edge * 0.35);
    } else if (part == 3) {
        col = vec3<f32>(0.0);
    } else if (part == 4) {
        // the seam where the lids part burns
        let seam = 1.0 - smoothstep(0.02, 0.14, data);
        col = stone + CRIMSON * (seam * 0.9 + edge * 0.1);
    } else {
        let pulse = heartbeat(time * 1.2 - data * 0.9);
        col = stone + CRIMSON * (edge * 0.12 + pulse * step(0.6, seed) * 0.5);
    }

    col = applyFogScaled(col, input.vFogDistance, 0.18);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
