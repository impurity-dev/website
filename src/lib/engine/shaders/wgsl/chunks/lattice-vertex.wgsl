#include<lattice-varyings>
#include<voxel>
#include<chaos>
#include<ripple>
#include<build>
#include<turn>

// One smooth field moves every cell: neighbours move together, so a structure sways and
// breathes as a whole and never shimmers. Roots stay put; the far end moves most.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let along = input.world0.w;
    let seed = input.world1.w;
    let kind = input.world2.w;
    let size = length(m[0].xyz);

    var centre = m[3].xyz;
    // the calm world stands still; only once it has turned does anything sway or breathe
    let anger = angerAt(centre);
    // a door's frame holds its shape; only the rest of the world sways
    let reach = select(
        along * along * shaderUniforms.sway + select(0.0, 1.0, kind > 1.5) * along * shaderUniforms.sway * 0.6,
        0.6,
        kind > 3.5
    ) * select(anger, 1.0, kind > 3.5) * select(1.0, 0.0, kind > 15.5 && kind < 16.5);
    centre.x += sin(time * 0.31 + centre.y * 0.012 + seed * 6.2831) * reach;
    centre.z += cos(time * 0.27 + centre.y * 0.010 + seed * 4.1) * reach;
    // an eye holds still, and its slit turns to find whoever looks (`seed` is the way it faces)
    if (kind > 15.5 && kind < 16.5 && along > 0.5) {
        let way = (seed - 0.5) * 6.2831853;
        let across = vec3<f32>(-sin(way), 0.0, cos(way));
        let toYou = shaderSystem.cameraPosition - centre;
        let look = vec2<f32>(dot(toYou, across), toYou.y);
        let aim = look / max(length(look), 0.001);
        centre += (across * aim.x + vec3<f32>(0.0, aim.y, 0.0)) * size * 0.3;
    }
    // the sheet in a door's mouth ripples out toward whoever looks, ring after ring
    if (kind > 4.5 && kind < 5.5) {
        centre.x -= (0.5 + 0.5 * sin(time * 1.4 - along * 14.0 + seed * 20.0)) * 2.4 * (1.0 - along * 0.4);
    }
    // a slow swell passes up the structure
    let swell = 1.0 + 0.10 * anger * sin(time * 0.7 - centre.y * 0.045 + seed * 6.2831);
    // tentacles come out as the world turns, root first, the tip last
    let grown = select(1.0, smoothstep(along - 0.08, along, anger * 1.1 - 0.02), kind > 1.5 && kind < 2.5);

    let undone = undoneOf(centre, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, seed);
    centre = undone.pos;
    // our own structures (the calm and angry light are one) ripple now and then, a ring of size and colour
    let ours = distance(shaderUniforms.calmAccent.rgb, shaderUniforms.accent.rgb) < 0.01;
    let ripple = rippleOf(centre, time);
    let built = builtOf(centre);
    let swollen = select(1.0, ripple.scale, ours);
    let local = input.position * size * swell * undone.scale * built.scale * grown * swollen;
    let finalPos = vec4<f32>(centre + local, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vNormal = input.normal;
    out.vWorldPos = finalPos.xyz;
    out.vAlong = along;
    out.vKind = kind;
    out.vSeed = seed;
    out.vBuilt = built.glow;
    out.vGlitch = select(0.0, ripple.wave, ours);
    out.fFogDistance = (shaderSystem.view * finalPos).z;
    out.position = shaderSystem.viewProjection * finalPos;
    return out;
}
