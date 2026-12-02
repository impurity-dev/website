#include<wormhole-varyings>
#include<voxel>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let tint = shaderUniforms.tint;
    let edge = edgeMask(input.vLocalPos, 0.07);
    // light runs down the tunnel's wall in bands, faster the faster we go
    let band = pow(0.5 + 0.5 * sin(input.vDepth * 90.0 + shaderUniforms.scroll * 0.9 - input.vRing * 6.0), 5.0);
    var col = tint * (0.1 + 0.55 * edge + 0.9 * band) * (0.5 + input.vGlow);
    if (input.vKind > 4.5) {
        // lightning and the light itself: nearly white, in the colour of the place
        col = mix(tint, vec3<f32>(1.0), 0.75) * input.vGlow * (0.7 + 0.3 * edge);
    }
    // a flash of the whole tunnel, as one does at the swap and the arrival
    col += mix(tint, vec3<f32>(1.0), 0.6) * shaderUniforms.flare * (0.3 + 0.7 * edge);
    // far down the tunnel it gives itself to the dark, but the light at the end does not
    col = col * select(1.0 - 0.85 * smoothstep(0.25, 0.9, input.vDepth), 1.0, input.vKind > 5.5);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
