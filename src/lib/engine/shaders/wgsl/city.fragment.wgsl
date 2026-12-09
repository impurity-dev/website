#include<shore-varyings>
#include<hash>
#include<voxel>
#include<living-stone>
#include<tide>
#include<storm>
#include<spotlights>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.04);
    let id = input.vData.x;
    let height = input.vData.y;
    let hot = input.vData.z;
    let side = 1.0 - step(0.5, abs(n.y));

    // dimmer than the cathedral: this is the background
    var col = livingStone(input.vLocalPos, n, id, time, 0.005, 0.06) * 0.8;

    // veins pulsing upward with the cathedral's heartbeat
    let vein = step(0.9, fract(id * 13.7)) * side;
    let beat = heartbeat(time * 0.8 - height * 0.012);
    col += CRIMSON * vein * (0.02 + beat * 0.5) * (0.4 + edge);

    // heaving voxels flush with blood-light
    col += CRIMSON * input.vData.w * (0.035 + edge * 0.22);
    // the seams of blocks being built or torn loose burn
    col += mix(CRIMSON, EMBER, id) * hot * (0.05 + edge * 0.85);

    // the city stands in the same water, and wears the same tide line
    let above = input.vWorldPos.y - input.vTide.x;
    if (above < 3.4) {
        let viewDir = normalize(shaderSystem.cameraPosition - input.vWorldPos);
        col = tideline(col, input.vWorldPos, n, viewDir, above, input.vTide.y, edge, time);
    }

    // ---- caught in a searchlight ----
    col += searchLight(input.vWorldPos) * (0.1 + max(n.y, 0.0) * 0.22 + edgeMask(input.vLocalPos, 0.06) * 0.7);

    col += FLASH_COLOR * flashLight(input.vWorldPos) * (0.1 + edge * 0.5);

    col = applyFogScaled(col, input.vFogDistance, shaderUniforms.fogScale);
    col = applyBanks(col, input.vWorldPos, input.position.xy);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
