#include<traffic-varyings>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    return vec4<f32>(input.vColor.rgb * 2.3, input.vColor.a * fogExp2(input.vFogDistance * 0.4));
}
