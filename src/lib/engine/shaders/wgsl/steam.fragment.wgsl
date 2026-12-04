#include<voxel-varyings>

// Soft, round, faint: in as it leaves the pot, gone as it cools. Laid over what is behind it,
// so it only ever brightens; the fog takes it with distance like everything else.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let t = input.vData.x;
    let r = length(input.vLocalPos.xy) * 2.0;
    let soft = 1.0 - smoothstep(0.15, 1.0, r);
    let fade = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.45, 1.0, t));
    let density = scene.vFogInfos.w;
    let seen = exp(-abs(input.vFogDistance) * density);
    let col = vec3<f32>(0.55, 0.6, 0.66) * soft * soft * fade * seen * shaderUniforms.steamShape.w;
    return vec4<f32>(col, 1.0);
}
