#include<beam-varyings>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let viewDir = normalize(shaderSystem.cameraPosition - input.vWorldPos);
    // brightest where you look through the most of it, fading to nothing at the edges
    // (gone a little before the true edge: the cone is a polygon, and its flat sides would show
    // as lines where the fade has not yet reached nothing)
    let face = abs(dot(normalize(input.vNormal), viewDir));
    let thickness = pow(smoothstep(0.12, 1.0, face), 1.8);
    let t = input.vAlong;
    let reach = mix(1.0, 0.22, t) * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.86, 1.0, t));
    // rain and smog drifting through it
    let haze = 0.8
        + 0.2 * sin(t * 31.0 - time * 4.0 + input.vWorldPos.y * 0.6) * sin(input.vWorldPos.x * 0.45 + input.vWorldPos.z * 0.3 + time * 1.3);
    let amount = thickness * reach * haze * shaderUniforms.power * fogExp2(input.vFogDistance * 0.25);
    return vec4<f32>(shaderUniforms.tint * (1.0 + (1.0 - t) * 0.8), clamp(amount, 0.0, 1.0));
}
