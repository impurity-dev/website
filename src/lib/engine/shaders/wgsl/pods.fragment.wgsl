#include<lattice-varyings>
#include<palette>
#include<voxel>
#include<fog>

// What each machine is doing, one entry for each, written by the city every frame:
// x = power (0 dead .. 1 running), y = slow (0..1), z = cordoned (0..1), w = out of the fleet's sight (0..1).

fn zoneColour(code: f32) -> vec3<f32> {
    // a, b, c, and the west region: the colour of each failure domain
    if (code < 0.17) { return vec3<f32>(0.1, 0.62, 1.0); }
    if (code < 0.5) { return vec3<f32>(1.0, 0.62, 0.12); }
    if (code < 0.83) { return vec3<f32>(0.3, 1.0, 0.4); }
    return vec3<f32>(0.78, 0.5, 1.0);
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.05);
    let state = podState[u32(floor(input.vSeed * 64.0))];
    let power = state.x;
    let slow = state.y;
    let cordon = state.z;
    let lost = state.w;
    let zone = zoneColour(input.vAlong);
    let core = input.vKind > 6.5;

    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let diff = max(dot(n, sunDir), 0.0) * 0.5 + 0.18;
    var col = vec3<f32>(0.026, 0.019, 0.024) * diff * 3.0;

    // a running machine glows in its zone's colour, its heart steadily; a slow one in amber, and uneasily
    let pulse = 0.5 + 0.5 * sin(time * mix(1.6, 5.5, slow) + input.vSeed * 40.0);
    let tint = mix(zone, vec3<f32>(1.0, 0.62, 0.1), slow);
    let heart = select(0.0, 3.2 + 1.6 * pulse, core);
    col += tint * (edge * (1.1 + 0.9 * pulse * slow) + 0.12 + heart) * power;
    // out of the fleet's sight (no heartbeat): the glow thins, as if it were a long way off
    col *= 1.0 - 0.6 * lost;
    // cordoned: shuttered, bars of dark across it
    let bars = step(0.5, fract(input.vWorldPos.y * 0.45));
    col *= 1.0 - cordon * (0.45 + 0.4 * bars);
    // dead: dark, with the last red of the cracks along its edges
    col += vec3<f32>(0.22, 0.02, 0.02) * edge * (1.0 - power) * 0.5;

    col = applyFog(col, input.fFogDistance);
    let faded = smoothstep(shaderUniforms.ceiling * 0.52, shaderUniforms.ceiling, input.vWorldPos.y) * shaderUniforms.lost;
    col = mix(col, scene.vFogColor.rgb, faded);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
