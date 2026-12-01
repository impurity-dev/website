#include<beam-varyings>

// A shaft of light: a unit cone (point at +y, base radius 1) stretched from `apex` to
// `tip`. Smooth geometry on purpose: light is the one thing here not made of blocks.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let axis = shaderUniforms.tip - shaderUniforms.apex;
    let heading = normalize(axis + vec3<f32>(0.0, -0.0001, 0.0));
    let helper = select(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(1.0, 0.0, 0.0), abs(heading.y) > 0.9);
    let side = normalize(cross(helper, heading));
    let other = cross(heading, side);
    let along = clamp(0.5 - input.position.y, 0.0, 1.0);
    let radius = shaderUniforms.radius;
    let worldPos = vec4<f32>(
        shaderUniforms.apex + axis * along + (side * input.position.x + other * input.position.z) * radius,
        1.0
    );

    var out: VertexOutput;
    out.vNormal = side * input.normal.x + other * input.normal.z;
    out.vWorldPos = worldPos.xyz;
    out.vAlong = along;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
