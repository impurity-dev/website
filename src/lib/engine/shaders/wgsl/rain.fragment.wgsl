#include<voxel-varyings>
#include<storm>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    // lightning, if there is any, makes them blaze
    // pale, cold streaks catching the neon: some take a little of the street's cyan or magenta
    var col = mix(vec3<f32>(0.32, 0.38, 0.46), vec3<f32>(0.42, 0.3, 0.48), input.vData.x);
    col += FLASH_COLOR * flashLight(input.vWorldPos) * 1.6;
    col = applyFog(col, input.vFogDistance);
    return vec4<f32>(col, 1.0);
}
