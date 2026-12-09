#include<voxel-varyings>
#include<voxel>

// A pane of glass (`engine/effects/glass.ts`): a thin box placed by the page, its size in its
// matrix.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let world = m * vec4<f32>(input.position, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = world.xyz;
    out.vNormal = normalize((m * vec4<f32>(input.normal, 0.0)).xyz);
    out.vFogDistance = (shaderSystem.view * world).z;
    out.vData = vec4<f32>(length(m[0].xyz), length(m[1].xyz), 0.0, 0.0);
    out.position = shaderSystem.viewProjection * world;
    return out;
}
