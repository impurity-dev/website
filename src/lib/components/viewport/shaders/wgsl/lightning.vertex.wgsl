#include<lightning-varyings>

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    var out: VertexOutput;
    out.vWorldPos = (shaderSystem.world * vec4<f32>(input.position, 1.0)).xyz;
    out.position = shaderSystem.worldViewProjection * vec4<f32>(input.position, 1.0);
    return out;
}
