#include<voxel-varyings>
#include<voxel>

// A screen on a wall (`engine/effects/screens.ts`): a flat sheet, its size in its matrix's
// columns; in their spare row who is on it (past 1, an eye), how far it has gone wrong (`look`)
// and how red it has gone. It never moves off its wall: the fragment does the haunting. Where
// you are, as seen from it, goes over in place of the normal.
// how far the whole sheet stands off the wall it is on
const CLEARANCE: f32 = 0.08;

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let look = input.world1.w;
    let rest = normalize(m[0].xz);
    let wide = length(m[2].xyz);
    let turned = rest;
    let across = vec3<f32>(-turned.y, 0.0, turned.x);
    let middle = m[3].xyz + vec3<f32>(rest.x, 0.0, rest.y) * CLEARANCE;
    let forward = vec3<f32>(turned.x, 0.0, turned.y);
    let world = vec4<f32>(middle + forward * 0.05 * input.position.x + m[1].xyz * input.position.y + across * wide * input.position.z, 1.0);
    let toward = normalize(shaderSystem.cameraPosition - middle);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = world.xyz;
    out.vNormal = vec3<f32>(dot(toward, across), dot(toward, normalize(m[1].xyz)), 0.0);
    out.vFogDistance = (shaderSystem.view * world).z;
    out.vData = vec4<f32>(input.world0.w, input.world1.w, input.world2.w, length(m[1].xyz) / max(length(m[2].xyz), 0.001));
    out.position = shaderSystem.viewProjection * world;
    // Only the box's front face is a screen. Its back and its thin sides lie within a hair's
    // depth of it and fight it (a black frame showing through the picture): send them off the
    // edge of the view, so one flat sheet is all that is ever drawn.
    if (input.normal.x < 0.5) {
        out.position = vec4<f32>(2.0, 2.0, 2.0, 1.0);
    }
    return out;
}
