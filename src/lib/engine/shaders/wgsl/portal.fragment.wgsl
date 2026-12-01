#include<field-varyings>
#include<voxel>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let edge = edgeMask(input.vLocalPos, 0.08);
    var col = input.vColor.rgb * input.vColor.a * (0.8 + edge * 0.6);
    // Portals are beacons: barely touched by the smog.
    col = applyFogScaled(col, input.vFogDistance, 0.3);
    return vec4<f32>(col, 1.0);
}
