#include<lattice-varyings>
#include<voxel>
#include<chaos>

// A place on the lattice. `podState` holds, first, a vec4 for each group (x = how hot, y = whether
// it is there) and then the swatches. A cell says its group in `seed`, its swatch in `kind`, and
// in `along` how it moves: 0 still, 0.5 hovering, 1 with light flowing by.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let along = input.world0.w;
    let group = input.world1.w;
    let kind = input.world2.w;
    let size = length(m[0].xyz);
    let state = podState[u32(group + 0.5)];

    var centre = m[3].xyz;
    // a hovering thing rises and falls as one
    if (along > 0.25 && along < 0.75) {
        centre.y += sin(time * 0.8 + group * 2.1) * 0.9;
    }
    // one slow swell passes through everything, so neighbours breathe together
    let breath = sin(time * 0.7 - (centre.x + centre.z) * 0.035 - centre.y * 0.05);
    var swell = 1.0 + 0.06 * breath;
    // what is reached for stirs, in a wave that climbs it
    swell += state.x * 0.16 * (0.5 + 0.5 * sin(time * 6.0 - centre.y * 0.45));

    let undone = undoneOf(centre, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, fract(group * 0.37));
    centre = undone.pos;
    let local = input.position * size * swell * undone.scale * state.y;
    let finalPos = vec4<f32>(centre + local, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vNormal = input.normal;
    out.vWorldPos = finalPos.xyz;
    out.vAlong = along;
    out.vKind = kind;
    out.vSeed = group;
    out.fFogDistance = (shaderSystem.view * finalPos).z;
    out.position = shaderSystem.viewProjection * finalPos;
    return out;
}
