#include<lattice-varyings>
#include<voxel>
#include<chaos>
#include<build>
#include<turn>

// The voxel city: cubes of any size, each of a material. Calm, nothing moves; once the world
// has turned, the buildings sway a little from the top and tentacles grow out of them.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let along = input.world0.w;
    let seed = input.world1.w;
    let material = input.world2.w;

    var centre = m[3].xyz;
    let anger = angerAt(centre);
    let tentacle = material > 10.5 && material < 11.5;
    let reach = along * along * shaderUniforms.sway * anger * select(0.25, 1.0, tentacle);
    centre.x += sin(time * 0.31 + centre.y * 0.012 + seed * 6.2831) * reach;
    centre.z += cos(time * 0.27 + centre.y * 0.010 + seed * 4.1) * reach;
    // tentacles come out as the world turns, root first, the tip last
    // (and none at all while calm: the curve is not quite nothing at the root)
    let grown = select(1.0, smoothstep(along - 0.08, along, anger * 1.1 - 0.02) * step(0.001, anger), tentacle);

    // people idle: each whole figure sways a little from its feet and breathes, in its own
    // time (its cubes share a seed, and lean by their height in it), never cube by cube
    let person = material > 16.5 && material < 20.5;
    if (person) {
        let pace = 0.45 + 0.35 * fract(seed * 7.13);
        let way = seed * 6.2831;
        let lean = sin(time * pace + way) * 0.16 * along;
        centre.x += cos(way) * lean;
        centre.z += sin(way) * lean;
        centre.y += sin(time * pace * 2.1 + way) * 0.035 * along;
    }

    // the train runs along the rail (the cube's own x axis), and is nowhere between trains
    let train = material > 14.5 && material < 16.5;
    let passing = shaderUniforms.train < 100000.0;
    if (train) {
        centre += normalize(m[0].xyz) * select(0.0, shaderUniforms.train, passing);
    }
    let running = select(1.0, select(0.0, 1.0, passing), train);

    let undone = undoneOf(centre, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, seed);
    centre = undone.pos;
    let built = builtOf(centre);
    // the cube is turned with the grid it was laid on (a street's): its axes are the matrix's
    // the road's slabs meet: no gap between them for the floor under it to show through
    let road = material > 12.5 && material < 14.5;
    let fill = select(vec3<f32>(1.0), vec3<f32>(1.0 / 0.94, 1.0, 1.0 / 0.94), road);
    let p = input.position * fill * undone.scale * built.scale * grown * running;
    let local = m[0].xyz * p.x + m[1].xyz * p.y + m[2].xyz * p.z;
    let normal = normalize(m[0].xyz * input.normal.x + m[1].xyz * input.normal.y + m[2].xyz * input.normal.z);
    let finalPos = vec4<f32>(centre + local, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vNormal = normal;
    out.vWorldPos = finalPos.xyz;
    out.vAlong = along;
    out.vKind = material;
    out.vSeed = seed;
    out.vBuilt = built.glow;
    out.fFogDistance = (shaderSystem.view * finalPos).z;
    out.position = shaderSystem.viewProjection * finalPos;
    return out;
}
