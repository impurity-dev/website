#include<ocean-varyings>
#include<ocean-wave>
#include<voxel>
#include<chaos>
#include<turn>

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let finalWorld = instanceWorld(input);

    var center = finalWorld * vec4<f32>(0.0, 0.0, 0.0, 1.0);
    // calm, it is flat ground that does not move; where the world has turned it is the sea
    let anger = angerAt(center.xyz);
    let sea = oceanSurface(center.xz, time) * anger;
    center.y += sea.x;

    // Water deep inside the walls can never be seen.
    let shore = shoreDistance(center.xz);
    // the sea flies apart with the rest of the world, block by block
    let undone = undoneOf(center.xyz, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, 0.5);
    center = vec4<f32>(undone.pos, center.w);
    // under a district that stands over the dark (the street, a ledge all along), no sea at all
    let hole = shaderUniforms.hole;
    let way = shaderUniforms.holeAxis;
    let rel = center.xz - hole.xy;
    let inHole = way.z > 0.5 && abs(dot(rel, way.xy)) < hole.z && abs(dot(rel, vec2<f32>(-way.y, way.x))) < hole.w;
    let scale = smoothstep(-5.0, -4.0, shore) * undone.scale * select(1.0, 0.0, inHole);
    let finalPos = center + finalWorld * vec4<f32>(input.position * scale, 0.0);

    var out: VertexOutput;
    out.vWave = sea.x;
    out.vFoam = exp(-abs(shore - 7.0) * 0.28) * sea.y;
    out.vLocalPos = input.position;
    out.vWorldPos = finalPos.xyz;
    out.vNormal = (finalWorld * vec4<f32>(input.normal, 0.0)).xyz;
    out.fFogDistance = (shaderSystem.view * finalPos).z;
    out.position = shaderSystem.viewProjection * finalPos;
    return out;
}
