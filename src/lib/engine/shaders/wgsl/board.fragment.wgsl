#include<voxel-varyings>
#include<fog>

// The kart scoreboard (`visit/arcade/scoreboard.ts`): its words, drawn into a picture by the page as
// the count changes, laid on a dark tube with scanlines, a faint glow round the letters and a bezel.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let p = input.vLocalPos;
    let uv = vec2<f32>(p.x + 0.5, 0.5 - p.y);
    let ink = textureSample(board, boardSampler, uv);
    let glow = textureSampleLevel(board, boardSampler, uv, 3.0);
    // scanlines over the picture
    let line = 0.82 + 0.18 * sin(uv.y * 360.0 * 3.14159);
    var col = vec3<f32>(0.015, 0.02, 0.035);
    col += glow.rgb * glow.a * 0.5;
    col = mix(col, ink.rgb * 1.7, ink.a) * line;
    // the bezel round the edge
    let edge = max(abs(p.x) - 0.485, abs(p.y) - 0.46);
    if (edge > 0.0) {
        col = vec3<f32>(0.08, 0.09, 0.11);
    }
    col *= 0.9 + 0.1 * sin(shaderUniforms.time * 2.0);
    col = applyFog(col, input.vFogDistance * 0.05);
    return vec4<f32>(col, 1.0);
}
