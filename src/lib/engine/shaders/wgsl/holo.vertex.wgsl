#include<voxel-varyings>
#include<voxel>

// A hologram (`engine/effects/holograms.ts`): a flat sheet of light, its size in its matrix's
// columns, its colour and its own number in their spare row.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let world = vec4<f32>(m[3].xyz + m[0].xyz * input.position.x + m[1].xyz * input.position.y + m[2].xyz * input.position.z, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = world.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (shaderSystem.view * world).z;
    out.vData = vec4<f32>(input.world0.w, input.world1.w, input.world2.w, length(m[1].xyz) / max(length(m[2].xyz), 0.001));
    out.position = shaderSystem.viewProjection * world;
    return out;
}
