#include<voxel-varyings>
#include<voxel>

// A neon sign (`engine/effects/neon.ts`): a thin box, its size and bearing in its matrix, its
// number in the spare of its first column.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    // not `m * position`: the spare row holds the sign's number
    let world = vec4<f32>(m[3].xyz + m[0].xyz * input.position.x + m[1].xyz * input.position.y + m[2].xyz * input.position.z, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = world.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (shaderSystem.view * world).z;
    out.vData = vec4<f32>(input.world0.w, 0.0, 0.0, 0.0);
    out.position = shaderSystem.viewProjection * world;
    return out;
}
