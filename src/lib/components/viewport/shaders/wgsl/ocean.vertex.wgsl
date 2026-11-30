#include<ocean-varyings>

fn wave(pIn: vec2<f32>) -> f32 {
    let time = shaderUniforms.time;
    var p = pIn;

    // ---------------------------------
    // LARGE SCALE DOMAIN WARP
    // bends coordinate space itself
    // ---------------------------------
    let warp = vec2<f32>(
        sin(p.y * 0.05 + time * 0.2),
        cos(p.x * 0.04 - time * 0.15)
    ) * 6.0;
    p += warp;

    // ---------------------------------
    // MULTI-LAYER WAVE FIELD
    // different frequencies
    // ---------------------------------
    var h = 0.0;
    // primary ocean motion
    h += sin(p.x * 0.15 + time) * cos(p.y * 0.15 + time * 0.7);
    // large slow wave
    h += sin((p.x + p.y) * 0.04 + time * 0.3);
    // directional sweep
    h += cos(p.x * 0.08 - time * 0.5);
    // radial field breakup
    h += sin(length(p) * 0.12 - time * 0.4);
    // normalize layers
    return h * 1.25;
}

fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453123);
}

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    // Thin-instance matrix columns are injected by Lite as world0..world3.
    let finalWorld = mat4x4<f32>(input.world0, input.world1, input.world2, input.world3);

    var center = finalWorld * vec4<f32>(0.0, 0.0, 0.0, 1.0);
    let rx = hash2(center.xz) - 0.5;
    let rz = hash2(center.zx) - 0.5;
    let offset = vec2<f32>(rx, rz) * 4.0;
    let h = wave(center.xz + offset);
    center.y += h;

    let finalPos = center + finalWorld * vec4<f32>(input.position, 0.0);

    var out: VertexOutput;
    out.vWave = h;
    out.vLocalPos = input.position;
    out.vWorldPos = finalPos.xyz;
    out.vNormal = (finalWorld * vec4<f32>(input.normal, 0.0)).xyz;
    out.fFogDistance = (shaderSystem.view * finalPos).z;
    out.position = shaderSystem.viewProjection * finalPos;
    return out;
}
