#include<voxel-varyings>
#include<fog>

// A piece of confetti (`visit/arcade/confetti.ts`): a flat bit of paper in a bright hue (`vData.x`),
// catching the light as it tumbles (its two faces flicker out of step).
fn paper(hue: f32) -> vec3<f32> {
    let k = vec3<f32>(0.0, 4.0, 2.0);
    let h = fract(hue) * 6.0;
    return clamp(abs((h + k) % 6.0 - 3.0) - 1.0, vec3<f32>(0.0), vec3<f32>(1.0));
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let hue = input.vData.x;
    let turn = 0.65 + 0.55 * sin(shaderUniforms.time * 16.0 + hue * 37.0 + input.vWorldPos.x);
    var col = mix(paper(hue), vec3<f32>(1.0), 0.18) * 1.5 * turn;
    col = applyFog(col, input.vFogDistance * 0.05);
    return vec4<f32>(col, 1.0);
}
