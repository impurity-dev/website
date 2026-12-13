#include<voxel-varyings>
#include<palette>
#include<fog>
#include<voxel>

// Broken street and building, lit dull by the maw's red from below, a rust-red rim on the edges.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let n = normalize(input.vNormal);
    let seed = input.vData.y;
    let base = mix(STEEL * 0.22, BRICK, step(0.6, seed));
    let below = clamp(-n.y * 0.5 + 0.5, 0.0, 1.0);
    var col = base * (0.35 + 0.9 * below) + CRIMSON * 0.12 * below;
    col = mix(col, EMBER * 0.6, edgeMask(input.vLocalPos, 0.08) * 0.55);
    col = applyFog(col, input.vFogDistance);
    return vec4<f32>(col, 1.0);
}
