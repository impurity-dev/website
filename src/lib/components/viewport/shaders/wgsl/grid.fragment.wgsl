#include<grid-varyings>

fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}

fn noise2(p: vec2<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);

    let h00 = hash2(i);
    let h10 = hash2(i + vec2<f32>(1.0, 0.0));
    let h01 = hash2(i + vec2<f32>(0.0, 1.0));
    let h11 = hash2(i + vec2<f32>(1.0, 1.0));

    let u = f * f * (3.0 - 2.0 * f);

    return mix(h00, h10, u.x) + (h01 - h00) * u.y * (1.0 - u.x) + (h11 - h10) * u.x * u.y;
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let uv = input.vUv;

    // FLOW DISTORTION
    var flowUv = uv;
    flowUv.x += noise2(uv * 3.0 + time * 0.2) * 0.2;
    flowUv.y += noise2(uv * 3.0 - time * 0.2) * 0.2;
    // stretch toward horizon (cinematic feel)
    flowUv.y = pow(max(flowUv.y, 0.0), 1.5);

    // ENERGY BANDS
    let bands = smoothstep(0.4, 1.0, sin(flowUv.y * 30.0 + time * 2.0));

    // STREAKS (directional lines)
    let streaks = pow(abs(sin(flowUv.x * 80.0 + time * 3.0)), 8.0);

    // RADIAL FOCUS
    let dist = distance(uv, vec2<f32>(0.5));
    let radial = 1.0 - smoothstep(0.0, 0.8, dist);

    // HEIGHT GLOW
    let h = smoothstep(-1.0, 1.0, input.vHeight);

    // COLOR
    let deep = vec3<f32>(0.0, 0.01, 0.03);
    let mid = vec3<f32>(0.0, 0.4, 0.5);
    let glow = vec3<f32>(0.2, 1.0, 0.7);

    var color = mix(deep, mid, radial);
    color += glow * bands * 0.6;
    color += glow * streaks * 0.8;
    color += glow * h * 0.7;

    // FRESNEL
    let viewDir = normalize(shaderSystem.cameraPosition - input.vPos);
    let fresnel = pow(1.0 - abs(dot(viewDir, vec3<f32>(0.0, 1.0, 0.0))), 3.0);
    color += glow * fresnel * 1.2;

    // VIGNETTE
    color *= 1.0 - smoothstep(0.2, 1.2, dist);

    return vec4<f32>(color, 1.0);
}
