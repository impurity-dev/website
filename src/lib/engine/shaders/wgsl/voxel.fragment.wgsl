#include<field-varyings>
#include<voxel>
#include<circuit>
#include<spotlights>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let accent = shaderUniforms.accent;
    let n = normalize(input.vNormal);
    let id = input.vData.x;
    let crest = input.vData.y;
    let albedo = input.vColor.rgb;
    let glow = input.vColor.a;
    let edge = edgeMask(input.vLocalPos, 0.045);

    // ---- dark machined surface, lit from above and rimmed by the realm's colour ----
    let key = max(dot(n, normalize(vec3<f32>(-0.3, 1.0, -0.4))), 0.0);
    let viewDir = normalize(shaderSystem.cameraPosition - input.vWorldPos);
    let rim = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
    var col = albedo * (0.12 + key * 0.5);
    col += accent * rim * 0.12;

    // ---- circuitry ----
    let trace = circuit(input.vLocalPos, n, id, time);
    col += accent * trace.x * (0.06 + trace.y * 1.4 + crest * 0.5);
    col += accent * edge * (0.05 + crest * 0.6);

    // ---- emissive voxels burn in their own colour ----
    col += albedo * glow * (0.85 + 0.15 * trace.x);

    // ---- caught in a searchlight ----
    col += searchLight(input.vWorldPos) * (0.1 + max(n.y, 0.0) * 0.22 + edgeMask(input.vLocalPos, 0.06) * 0.7);

    col = applyFogScaled(col, input.vFogDistance, shaderUniforms.fogScale);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
