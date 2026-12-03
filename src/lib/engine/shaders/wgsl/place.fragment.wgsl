#include<lattice-varyings>
#include<voxel>
#include<spotlights>
#include<fog>
#include<swell-light>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.05);
    let accent = shaderUniforms.accent.rgb;
    let heat = podState[u32(input.vSeed + 0.5)].x;
    let swatch = podState[u32(input.vKind + 0.5)];
    let albedo = swatch.rgb;

    // the same dark stone as the city's, taking the colour of what it is
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.4));
    let diff = max(dot(n, sunDir), 0.0) * 0.5 + 0.18;
    var col = albedo * diff * 0.9;

    // the lattice glows along its cell edges, and light swells through each thing in its own
    // direction and its own time
    let own = fract(input.vSeed * 0.6180339 + 0.13);
    let heading = normalize(vec3<f32>(cos(own * 6.2831), 0.9, sin(own * 6.2831)));
    let swell = swellLight(dot(input.vWorldPos, heading) * 0.012, input.vWorldPos, own, time);
    // far off, a grid of bright lines is only noise: there the edges give way
    let near = 1.0 - 0.75 * smoothstep(90.0, 380.0, input.fFogDistance);
    col += accent * edge * (0.2 + 1.5 * swell) * near + accent * swell * 0.05;

    // what burns, burns in its own colour; light flows along what flows
    var glow = swatch.a;
    if (input.vAlong > 0.75) {
        let carried = 0.5 + 0.5 * sin(time * 2.4 - (input.vWorldPos.x + input.vWorldPos.y + input.vWorldPos.z) * 0.22);
        glow *= 0.55 + 0.9 * carried;
    }
    col += albedo * glow * (0.62 + 0.7 * edge) * (1.0 + heat * 2.2);
    // and what is reached for lights along its edges, burning or not
    col += (accent * 5.0 + albedo * 0.6) * edge * heat;

    col += searchLight(input.vWorldPos) * (0.1 + max(n.y, 0.0) * 0.22 + edge * 0.7);
    col = applyFog(col, input.fFogDistance);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
