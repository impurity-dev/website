#include<arms-varyings>
#include<voxel>

// The visitor's own arms (`engine/viewmodel`): placed in the view's space, not the world's, and
// drawn into the nearest sliver of the depth (reversed here: 1 is nearest), so no wall cuts them.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let local = (instanceWorld(input) * vec4<f32>(input.position, 1.0)).xyz;
    let basis = mat3x3<f32>(shaderUniforms.axisX, shaderUniforms.axisY, shaderUniforms.axisZ);
    let p = shaderUniforms.origin + basis * local;

    var out: VertexOutput;
    out.vNormal = normalize(basis * input.normal);
    out.vLocalPos = input.position;
    out.vColour = input.instanceColor;
    out.vView = p;
    out.position = vec4<f32>(p.xy * shaderUniforms.lens, (1.0 - 0.002 * p.z) * p.z, p.z);
    return out;
}
