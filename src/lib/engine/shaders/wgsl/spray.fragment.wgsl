#include<voxel-varyings>
#include<palette>
#include<voxel>
#include<storm>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let n = normalize(input.vNormal);
    let life = input.vData.y;
    let edge = edgeMask(input.vLocalPos, 0.12);

    // bright, slightly HDR whitewater that cools as it falls
    let fresh = 1.0 - life;
    // dirty pink-grey spume, lit red from the sea's glow
    var col = mix(vec3<f32>(0.08, 0.022, 0.032), vec3<f32>(0.36, 0.24, 0.28), fresh);
    col *= 0.6 + 0.4 * max(n.y, 0.0);
    col += vec3<f32>(1.0, 0.12, 0.1) * edge * fresh * 0.8;
    // ours: spray off ground we raise is clean warm white, the sea's spume stays the Watcher's
    col = mix(col, OUR_LIGHT * (0.35 + 0.65 * fresh) * (0.6 + 0.4 * max(n.y, 0.0)), input.vData.w);
    col += FLASH_COLOR * flashLight(input.vWorldPos) * 1.2;

    col = applyFog(col, input.vFogDistance);
    return vec4<f32>(col, 1.0);
}
