#include<ocean-varyings>
#include<hash>
#include<voxel>
#include<living-stone>
#include<ocean-wave>
#include<tide>
#include<door-light>
#include<storm>
#include<spotlights>
#include<fog>
#include<turn>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.045);

    // ---- wave + instance identity ----
    let waveT = clamp((input.vWave + 5.0) * 0.1, 0.0, 1.0);
    let id = hash2(floor(input.vWorldPos.xz + vec2<f32>(0.5)));
    let topness = max(0.0, n.y);
    let shore = shoreDistance(input.vWorldPos.xz);
    // toward the walls the water takes on the stone's own look, so there is no seam
    let shallows = 1.0 - smoothstep(4.0, 20.0, shore);

    // ---- the same living stone as everything else, a shade darker out at sea ----
    var col = livingStone(input.vLocalPos, n, id, time, 0.004 + shallows * 0.01, 0.06 + shallows * 0.16) * (0.75 + 0.25 * shallows);
    let viewDir = normalize(shaderSystem.cameraPosition - input.vWorldPos);
    col = wetSheen(col, input.vWorldPos, n, viewDir, time, 1.0);
    // crests catch a little more of the red light, so the swell reads as water
    col += vec3<f32>(0.05, 0.006, 0.012) * smoothstep(0.5, 1.0, waveT) * topness * (0.5 + edge * 2.0);

    // ---- the cathedral's roots run on under the water, carrying its heartbeat out ----
    let beat = shorePulse(shore, time);
    let root = rootStrength(input.vWorldPos.xz) * exp(-max(shore - 6.0, 0.0) / 22.0);
    col += CRIMSON * root * (0.05 + beat * 0.9) * (0.25 + edge * 1.6);
    let vein = step(0.93, id);
    col += CRIMSON * beat * (vein * (0.05 + edge * 0.5) + edge * 0.1);

    // ---- surf breaking on the steps ----
    let foam = smoothstep(0.12, 0.7, input.vFoam);
    let broken = hash2(floor(input.vWorldPos.xz * 1.3) + vec2<f32>(floor(time * 2.5)));
    col = mix(col, FOAM * (0.6 + 0.4 * topness), foam * 0.7 * step(0.3, broken));
    col += CRIMSON * edge * foam * 0.5;

    // ---- the doors' light lies broken on the moving surface ----
    let shimmer = 0.45 + 0.55 * sin(input.vWorldPos.x * 1.9 + time * 2.4 + input.vWave * 2.0 + id * 2.0);
    col += doorSpill(input.vWorldPos) * (topness * shimmer * 0.7 + edge * 0.55);

    // ---- caught in a searchlight ----
    col += searchLight(input.vWorldPos) * (0.1 + max(n.y, 0.0) * 0.22 + edgeMask(input.vLocalPos, 0.06) * 0.7);

    // ---- lightning flash ----
    col += FLASH_COLOR * flashLight(input.vWorldPos) * (0.12 + 0.35 * topness + edge * 0.35);

    // ---- the calm night: the same blocks in deep blue, lighter where they stand up ----
    let anger = angerAt(input.vWorldPos);
    let grid = edgeMask(input.vLocalPos, 0.03);
    let rise = smoothstep(-2.4, -0.2, input.vWave);
    var calmSea = mix(vec3<f32>(0.002, 0.009, 0.032), vec3<f32>(0.006, 0.045, 0.14), rise) * (0.35 + 0.65 * topness);
    calmSea += vec3<f32>(0.02, 0.16, 0.5) * grid * (0.05 + 0.3 * rise * rise + 0.12 * step(0.94, id));
    calmSea = wetSheen(calmSea, input.vWorldPos, n, viewDir, time, 0.35);
    calmSea += doorSpill(input.vWorldPos) * (topness * 0.4 + edge * 0.3)
        + searchLight(input.vWorldPos) * (0.1 + topness * 0.2 + grid * 0.5);
    col = mix(calmSea, col, anger);
    // the front of the change burns as it crosses the floor
    col += vec3<f32>(1.0, 0.18, 0.3) * turnEdge(input.vWorldPos) * (0.06 + grid * 1.2);

    col = applyFog(col, input.fFogDistance);
    col = applyBanks(col, input.vWorldPos, input.position.xy);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
