#include<drone-varyings>

fn tilted(v: vec3<f32>, pitch: f32, spin: f32) -> vec3<f32> {
    let cp = cos(pitch);
    let sp = sin(pitch);
    let leaned = vec3<f32>(v.x, v.y * cp - v.z * sp, v.y * sp + v.z * cp);
    let c = cos(spin);
    let s = sin(spin);
    return vec3<f32>(leaned.x * c + leaned.z * s, leaned.y, leaned.z * c - leaned.x * s);
}

// One smooth part of a drone, placed by `centre`, leaned by `pitch` and spun by `spin`.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let turned = tilted(input.position, shaderUniforms.pitch, shaderUniforms.spin);
    let worldPos = vec4<f32>(shaderUniforms.centre + turned, 1.0);

    var out: VertexOutput;
    out.vNormal = tilted(input.normal, shaderUniforms.pitch, shaderUniforms.spin);
    out.vWorldPos = worldPos.xyz;
    out.vLocalPos = input.position;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
