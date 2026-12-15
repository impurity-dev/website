#include<voxel-varyings>
#include<voxel>

// The kart scoreboard (`visit/arcade/scoreboard.ts`): a flat box hung over the course.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let worldPos = instanceWorld(input) * vec4<f32>(input.position, 1.0);
    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vData = vec4<f32>(0.0);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
