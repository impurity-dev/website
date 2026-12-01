#include<sky-varyings>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let dir = normalize(input.vDirection);
    let up = clamp(dir.y, 0.0, 1.0);

    // Simple atmospheric gradient. Turbidity washes the zenith toward the horizon colour.
    let haze = clamp(shaderUniforms.turbidity / 10.0, 0.0, 1.0);
    // smog lit from below by a city you cannot see
    let horizon = vec3<f32>(0.20, 0.05, 0.06);
    let zenith = mix(vec3<f32>(0.01, 0.008, 0.012), horizon, haze * 0.2);
    var col = mix(horizon, zenith, pow(up, 0.5));

    // A dim, bloody smear where the sun should be.
    let sunDir = normalize(shaderUniforms.sunPosition);
    let sunAmount = max(dot(dir, sunDir), 0.0);
    col += vec3<f32>(0.6, 0.1, 0.1) * pow(sunAmount, 8.0) * 0.15;

    col *= shaderUniforms.luminance;

    // The skybox sits `skyDistance` units away, so fog it like geometry at that range.
    col = applyFog(col, shaderUniforms.skyDistance);

    return vec4<f32>(col, 1.0);
}
