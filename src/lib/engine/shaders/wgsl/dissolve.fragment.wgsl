#include<voxel-varyings>
#include<palette>
#include<fog>
#include<voxel>

// What the shot takes, disintegrating as matrix code: dark cubes of the body whose faces turn to
// columns of flickering glyphs in the beam's colour, a bright head leading each column down, as the
// front passes them (the smaller a cube, the further gone). `look`: x the cube's whole edge, y the
// reduced-motion fade, z the time. Under reduced motion the glyphs hold still and the cubes fade to them.
fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}

// A glyph: a 3 by 5 grid of bits, drawn for one cell of a face and a moment in time.
fn glyph(cell: vec2<f32>, local: vec2<f32>, seed: f32) -> f32 {
    let bit = floor(local * vec2<f32>(3.0, 5.0));
    return step(0.5, hash2(bit + cell * 7.31 + seed));
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let ratio = clamp(input.vData.x / shaderUniforms.look.x, 0.0, 1.0);
    // the whole body is code from the first frame (no steel to turn green), the cubes only wearing thinner
    let gone = clamp(0.9 + (1.0 - ratio) * 3.0 + shaderUniforms.look.y, 0.0, 1.0);
    let body = mix(STEEL * 0.22, BRICK * 0.6, step(0.6, input.vData.y));

    // the face being seen, as a flat grid of cells: columns of the code, a few cells high
    let p = input.vLocalPos;
    let a = abs(p);
    var uv = p.xy;
    if (a.x >= a.y && a.x >= a.z) {
        uv = p.zy;
    } else if (a.y >= a.z) {
        uv = p.xz;
    }
    let grid = (uv + 0.5) * vec2<f32>(3.0, 5.0);
    let cell = floor(grid);
    let local = fract(grid);
    let t = shaderUniforms.look.z;
    // each column falls at its own pace, its head bright and its tail fading; the glyphs change as they go
    let column = hash2(vec2<f32>(cell.x, input.vData.y * 91.0));
    let head = fract(column - t * (0.8 + column * 1.2));
    let fall = (cell.y + 0.5) / 5.0;
    let trail = pow(clamp(1.0 - fract(head - fall), 0.0, 1.0), 3.0);
    let ticks = floor(t * 10.0 + column * 8.0);
    let code = glyph(cell, local, ticks * 0.37 + input.vData.y * 13.0) * (0.35 + 0.65 * trail);
    let lead = step(0.93, trail);

    let green = shaderUniforms.beam;
    var glow = green * (0.4 + 2.4 * code) + vec3<f32>(0.7, 1.0, 0.8) * lead * 1.4;
    glow = glow * (0.6 + 0.8 * (1.0 - ratio));
    var col = mix(body, glow, gone);
    col = col + green * edgeMask(input.vLocalPos, 0.08) * 0.8 * gone;
    col = applyFog(col, input.vFogDistance);
    return vec4<f32>(col, 1.0);
}
