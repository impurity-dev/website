#include<voxel-varyings>

// Round, but eaten into wisps by waves that churn as it rises: in as it leaves the pot, gone as
// it cools. Laid over what is behind it, so it reads against lit walls as well as dark ones; the
// fog takes it with distance like everything else.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let t = input.vData.x;
    let p = input.vLocalPos.xy;
    // Waves bent through one another, not value noise: that lies on a square grid, and a big puff
    // high up shows its cells as squares. Each puff is turned its own way and has its own phase.
    let a = input.vData.z * 6.2831;
    let q = vec2<f32>(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
    let phase = input.vData.y * 31.0;
    let w1 = sin(q.x * 9.0 + sin(q.y * 7.0 + phase) * 1.7 - t * 3.0);
    let w2 = sin(q.y * 11.0 + sin(q.x * 8.0 - phase) * 1.4 + t * 4.0);
    let w3 = sin((q.x + q.y) * 17.0 + sin((q.x - q.y) * 9.0 + phase * 0.7) * 1.2 - t * 5.0);
    let wisp = clamp(0.5 + 0.3 * w1 + 0.2 * w2 + 0.12 * w3, 0.0, 1.0);
    let r = length(p) * 2.0 + (0.5 - wisp) * 0.9;
    let soft = (1.0 - smoothstep(0.1, 1.0, r)) * (1.0 - smoothstep(0.7, 1.0, length(p) * 2.0));
    let fade = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.4, 1.0, t));
    // a puff close to the eyes would be cut straight by the near plane (a square edge): thin it out first
    let seen = exp(-abs(input.vFogDistance) * scene.vFogInfos.w) * smoothstep(0.2, 1.6, abs(input.vFogDistance));
    // warm where it leaves the lit pot, cooler as it goes up
    let col = mix(vec3<f32>(0.62, 0.55, 0.48), vec3<f32>(0.4, 0.46, 0.56), t) * (0.75 + 0.5 * wisp);
    let cover = soft * fade * seen * (0.55 + 0.9 * wisp) * shaderUniforms.steamShape.w;
    return vec4<f32>(col, clamp(cover, 0.0, 1.0));
}
