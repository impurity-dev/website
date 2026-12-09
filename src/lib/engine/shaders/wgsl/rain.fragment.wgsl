#include<voxel-varyings>
#include<storm>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    // lightning, if there is any, makes them blaze
    // pale, cold streaks catching the neon: some take a little of the street's cyan or magenta
    var col = mix(vec3<f32>(0.2, 0.25, 0.32), vec3<f32>(0.27, 0.19, 0.31), input.vData.x);
    col += FLASH_COLOR * flashLight(input.vWorldPos) * 1.6;
    col = applyFog(col, input.vFogDistance);
    return vec4<f32>(col, 1.0);
}
