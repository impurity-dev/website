#include<sky-varyings>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let dir = normalize(input.vDirection);
    let up = clamp(dir.y, 0.0, 1.0);

    // Simple atmospheric gradient. Turbidity washes the zenith toward the horizon colour.
    let haze = clamp(shaderUniforms.turbidity / 10.0, 0.0, 1.0);
    let horizon = vec3<f32>(0.55, 0.62, 0.70);
    let zenith = mix(vec3<f32>(0.10, 0.25, 0.55), horizon, haze * 0.5);
    var col = mix(horizon, zenith, pow(up, 0.5));

    // Sun disc + halo.
    let sunDir = normalize(shaderUniforms.sunPosition);
    let sunAmount = max(dot(dir, sunDir), 0.0);
    col += vec3<f32>(1.0, 0.9, 0.7) * (pow(sunAmount, 8.0) * 0.25 + pow(sunAmount, 512.0) * 4.0);

    col *= shaderUniforms.luminance;

    // The skybox sits `skyDistance` units away, so fog it like geometry at that range.
    col = applyFog(col, shaderUniforms.skyDistance);

    return vec4<f32>(col, 1.0);
}
