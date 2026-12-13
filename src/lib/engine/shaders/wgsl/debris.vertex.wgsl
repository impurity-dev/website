#include<voxel-varyings>
#include<voxel>

// A piece of what falls with you (`engine/effects/debris.ts`): a cube placed, turned and sized by
// its matrix. `vData` carries its size and a seed taken from where the matrix puts it.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let world = m * vec4<f32>(input.position, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = world.xyz;
    out.vNormal = normalize((m * vec4<f32>(input.normal, 0.0)).xyz);
    out.vFogDistance = (shaderSystem.view * world).z;
    out.vData = vec4<f32>(length(m[0].xyz), fract(sin(dot(m[3].xyz, vec3<f32>(12.9898, 78.233, 37.719))) * 43758.5453), 0.0, 0.0);
    out.position = shaderSystem.viewProjection * world;
    return out;
}
