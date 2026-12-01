#include<drone-varyings>
#include<fog>

// Polished black metal, lit from above and rimmed by its own running lights.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let n = normalize(input.vNormal);
    let viewDir = normalize(shaderSystem.cameraPosition - input.vWorldPos);
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let diffuse = max(dot(n, sunDir), 0.0);
    let gloss = pow(max(dot(reflect(-sunDir, n), viewDir), 0.0), 50.0);
    let rim = pow(1.0 - abs(dot(n, viewDir)), 2.5);
    var col = vec3<f32>(0.018, 0.019, 0.026) * (0.5 + diffuse * 2.0) + vec3<f32>(0.7, 0.75, 0.9) * gloss * 0.6;
    col += shaderUniforms.tint * rim * 0.8;
    // running lights chasing round whatever is banded
    let band = step(0.55, fract(atan2(input.vLocalPos.z, input.vLocalPos.x) * 1.2732 + shaderUniforms.time));
    col += shaderUniforms.tint * shaderUniforms.glow * mix(1.0, band, shaderUniforms.banded);
    col = applyFogScaled(col, input.vFogDistance, 0.35);
    return vec4<f32>(col, 1.0);
}
