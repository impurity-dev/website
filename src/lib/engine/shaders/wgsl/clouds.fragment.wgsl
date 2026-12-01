#include<voxel-varyings>
#include<voxel>
#include<storm>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let n = normalize(input.vNormal);
    let id = input.vData.x;
    let edge = edgeMask(input.vLocalPos, 0.04);

    // bruised underside, lit faintly red by the sea's glow below
    let up = n.y * 0.5 + 0.5;
    var col = mix(vec3<f32>(0.04, 0.011, 0.017), vec3<f32>(0.016, 0.013, 0.021), up);
    col *= 0.55 + id * 0.9;
    // the same faintly lit seams as the stone below
    col += vec3<f32>(0.09, 0.008, 0.016) * edge * step(0.72, fract(id * 7.31));
    col -= edge * 0.008;

    // lightning lights the ceiling from inside
    let flash = flashLight(input.vWorldPos);
    col += FLASH_COLOR * flash * (0.6 + 0.8 * (1.0 - up)) * (0.7 + id * 0.6);

    // clouds sit high above the murk, so the fog barely touches them
    col = applyFogScaled(col, input.vFogDistance, shaderUniforms.fogScale);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
