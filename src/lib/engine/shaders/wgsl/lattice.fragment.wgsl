#include<lattice-varyings>
#include<palette>
#include<voxel>
#include<fog>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.05);
    let accent = shaderUniforms.accent.rgb;

    // the world's own dark stone, lit smoothly from above: no per-cell variation at all
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let diff = max(dot(n, sunDir), 0.0) * 0.5 + 0.18;
    var col = vec3<f32>(0.026, 0.019, 0.024) * diff * 3.0;

    // the lattice glows along its cell edges, brightest where a slow beat passes up it
    let beat = 0.5 + 0.5 * sin(input.vWorldPos.y * 0.05 - time * 0.9 + input.vAlong * 3.0);
    let ribs = select(0.55, 1.0, input.vKind > 0.5 && input.vKind < 1.5);
    let drift = select(1.0, 0.8, input.vKind > 2.5);
    col += accent * edge * (0.18 + 0.5 * pow(beat, 3.0)) * ribs * drift;
    col += accent * 0.035 * (1.0 - input.vAlong);

    col = applyFog(col, input.fFogDistance);
    // the heights are lost in the cloud: they give themselves to the fog before they are seen
    let lost = smoothstep(shaderUniforms.ceiling * 0.52, shaderUniforms.ceiling, input.vWorldPos.y) * shaderUniforms.lost;
    col = mix(col, scene.vFogColor.rgb, lost);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
