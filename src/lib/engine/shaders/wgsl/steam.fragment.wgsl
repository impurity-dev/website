#include<voxel-varyings>
#include<noise>

// Round, but eaten into wisps by noise that churns as it rises: in as it leaves the pot, gone as
// it cools. Laid over what is behind it, so it reads against lit walls as well as dark ones; the
// fog takes it with distance like everything else.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let t = input.vData.x;
    let p = input.vLocalPos.xy;
    // `noise3` reads only x and y, so the churn is the pattern sliding through the puff
    let churn = vec3<f32>(p * 4.5 + vec2<f32>(input.vData.y * 31.0, -t * 2.5), 0.0);
    let wisp = noise3(churn) * 0.65 + noise3(churn * 2.3 + vec3<f32>(t * 3.0)) * 0.35;
    let r = length(p) * 2.0 + (0.5 - wisp) * 0.9;
    let soft = (1.0 - smoothstep(0.1, 1.0, r)) * (1.0 - smoothstep(0.7, 1.0, length(p) * 2.0));
    let fade = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.4, 1.0, t));
    let seen = exp(-abs(input.vFogDistance) * scene.vFogInfos.w);
    // warm where it leaves the lit pot, cooler as it goes up
    let col = mix(vec3<f32>(0.62, 0.55, 0.48), vec3<f32>(0.4, 0.46, 0.56), t) * (0.75 + 0.5 * wisp);
    let cover = soft * fade * seen * (0.55 + 0.9 * wisp) * shaderUniforms.steamShape.w;
    return vec4<f32>(col, clamp(cover, 0.0, 1.0));
}
