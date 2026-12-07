#include<voxel-varyings>
#include<voxel>

// The sheet in a doorway you can go through (`engine/scene/doorway.ts`): flat, as wide and
// high as the instance's matrix. `vNormal` is the way it faces; `vData` its half width and
// height, whether it is round, and whether this is one of its two faces.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let worldPos = m * vec4<f32>(input.position, 1.0);
    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = normalize(m[2].xyz);
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vData = vec4<f32>(length(m[0].xyz) * 0.5, length(m[1].xyz) * 0.5, shaderUniforms.round, abs(input.normal.z));
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
