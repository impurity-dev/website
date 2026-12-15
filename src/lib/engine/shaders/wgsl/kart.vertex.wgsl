#include<voxel-varyings>
#include<voxel>

// A kart on the arcade's loop (`visit/arcade/karts.ts`): one box per part, placed by the page. The
// part's number rides in the first column's `w` (every part of a kart is one mesh), and is taken
// out before the matrix is used.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let raw = instanceWorld(input);
    let m = mat4x4<f32>(vec4<f32>(raw[0].xyz, 0.0), raw[1], raw[2], raw[3]);
    let worldPos = m * vec4<f32>(input.position, 1.0);
    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = normalize((m * vec4<f32>(input.normal, 0.0)).xyz);
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vData = vec4<f32>(raw[0].w, 0.0, 0.0, 0.0);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
