#include<voxel-varyings>
#include<hash>
#include<voxel>

/** Wrap `v` into [-half, half). */
fn wrapCentred(v: vec2<f32>, half: f32) -> vec2<f32> {
    let size = 2.0 * half;
    return v - size * floor((v + half) / size);
}

// A seamless cloud tile, wrapped around the camera on both axes so the ceiling
// covers the whole sky wherever you look or fly. Voxels shrink near the tile's
// edge (far from the camera) so the wrap never pops.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let extent = shaderUniforms.cloudExtent;
    let finalWorld = instanceWorld(input);
    let base = finalWorld[3].xyz;
    let id = hash2(base.xz + vec2<f32>(base.y));

    let drifted = base.xz + shaderUniforms.cloudWind * time;
    let rel = wrapCentred(drifted - shaderSystem.cameraPosition.xz, extent);
    var center = vec3<f32>(shaderSystem.cameraPosition.x + rel.x, base.y, shaderSystem.cameraPosition.z + rel.y);
    center.y += sin(time * 0.3 + id * 6.28318) * 0.5;

    let edge = max(abs(rel.x), abs(rel.y));
    let fade = 1.0 - smoothstep(extent * 0.8, extent, edge);
    // each block breathes on its own, so the ceiling is never a flat slab
    let breathe = 0.86 + 0.14 * sin(time * (0.25 + id * 0.3) + id * 40.0);
    center.y += (id - 0.5) * 1.6;
    // the ceiling parts around the cathedral's spires
    let clearing = smoothstep(shaderUniforms.cloudClearing.x, shaderUniforms.cloudClearing.y, length(center.xz) + (id - 0.5) * 16.0);
    let local = input.position * fade * breathe * clearing;
    let worldPos = vec4<f32>(center + (finalWorld * vec4<f32>(local, 0.0)).xyz, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = (finalWorld * vec4<f32>(input.normal, 0.0)).xyz;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vData = vec4<f32>(id, base.y, 0.0, 0.0);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
