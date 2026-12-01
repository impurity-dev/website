#include<voxel-varyings>
#include<voxel>
#include<fog>

// HDR core so the bloom pass turns each bolt voxel into a glare.
const BOLT_CORE = vec3<f32>(3.0, 2.5, 4.6);

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let edge = edgeMask(input.vLocalPos, 0.1);
    var col = BOLT_CORE * shaderUniforms.intensity * (1.0 + edge * 0.6);
    col = applyFogScaled(col, input.vFogDistance, 0.2);
    return vec4<f32>(col, 1.0);
}
