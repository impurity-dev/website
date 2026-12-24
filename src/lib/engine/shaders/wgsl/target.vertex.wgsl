#include<voxel-varyings>
#include<voxel>

// A volume round something the visor has hold of (`engine/effects/surface/target-field.ts`): its size in its matrix's
// columns, its colour in their spare row, and in the matrix's last spare place which it is (0 scanned, 1 attacked).
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let world = vec4<f32>(m[3].xyz + m[0].xyz * input.position.x + m[1].xyz * input.position.y + m[2].xyz * input.position.z, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = world.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (shaderSystem.view * world).z;
    out.vData = vec4<f32>(input.world0.w, input.world1.w, input.world2.w, input.world3.w);
    out.position = shaderSystem.viewProjection * world;
    return out;
}
