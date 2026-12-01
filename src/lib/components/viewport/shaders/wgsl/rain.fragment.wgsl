#include<voxel-varyings>
#include<storm>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    // faint, cold streaks catching the red glow below; lightning makes them blaze
    var col = mix(vec3<f32>(0.11, 0.085, 0.115), vec3<f32>(0.19, 0.075, 0.09), input.vData.x);
    col += FLASH_COLOR * flashLight(input.vWorldPos) * 1.6;
    col = applyFog(col, input.vFogDistance);
    return vec4<f32>(col, 1.0);
}
