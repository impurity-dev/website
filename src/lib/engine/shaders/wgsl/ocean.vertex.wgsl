#include<ocean-varyings>
#include<ocean-wave>
#include<voxel>

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let finalWorld = instanceWorld(input);

    var center = finalWorld * vec4<f32>(0.0, 0.0, 0.0, 1.0);
    let sea = oceanSurface(center.xz, time);
    center.y += sea.x;

    // Water deep inside the walls can never be seen.
    let shore = shoreDistance(center.xz);
    let scale = smoothstep(-5.0, -4.0, shore);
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
