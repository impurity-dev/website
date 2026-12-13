#include<lattice-varyings>
#include<palette>
#include<voxel>
#include<fog>
#include<swell-light>
#include<watcher-skin>

// What each machine is doing, two entries for each, written by the city every frame:
// [2n] x = power (0 dead .. 1 running), y = slow (0..1), z = cordoned (0..1), w = out of the fleet's sight (0..1);
// [2n + 1] x = leads its group (0..1).

// a machine is the Watcher's: char and flesh (amber when slow); the zone it sits in is told by the
// shape of its pod, not its colour. Only a leader's crown burns warm white.
fn zoneColour(code: f32) -> vec3<f32> {
    return BLOOD;
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.05);
    let slot = u32(floor(input.vSeed * 64.0));
    let state = podState[slot * 2u];
    let extra = podState[slot * 2u + 1u];
    let leads = extra.x;
    let beat = extra.y;
    let job = extra.z;
    let busy = extra.w;
    let power = state.x;
    let slow = state.y;
    let cordon = state.z;
    let lost = state.w;
    let zone = zoneColour(input.vAlong);
    // a crown is there only while its machine leads, and burns bright when it does
    if (input.vKind > 10.5) {
        if (leads < 0.05) { discard; }
        let flare = 0.7 + 0.3 * sin(time * 2.4 + input.vSeed * 30.0);
        var crown = vec3<f32>(1.0, 0.92, 0.6) * (0.7 + 0.4 * flare) * leads;
        crown = applyFog(crown, input.fFogDistance);
        return vec4<f32>(crown, 1.0);
    }
    // a job being made: a ring round the machine, filling as the work does
    if (input.vKind > 11.5) {
        if (job <= 0.0) { discard; }
        if (input.vAlong > job) { discard; }
        var ring = EMBER * (1.4 + 0.8 * sin(time * 5.0 + input.vSeed * 20.0));
        ring = applyFog(ring, input.fFogDistance);
        return vec4<f32>(ring, 1.0);
    }
    let core = input.vKind > 6.5;

    // a running machine wears the Watcher's skin (amber and uneasy when slow, its heart beating with
    // the machine's own heartbeat to the control plane); a dead one is char gone cold
    let pulse = 0.5 + 0.5 * sin(time * mix(1.6, 5.5, slow) + input.vSeed * 40.0);
    let heart = select(0.0, 0.5 + 0.3 * pulse + 1.4 * beat, core);
    // light swells over each shell in its own time; the heart's flash stays the machine's own
    let swell = swellLight(input.vWorldPos.y * 0.03, input.vWorldPos, input.vSeed, time);
    var skin = skinOf(input.vWorldPos, n, input.vWorldPos.y * 0.03 + swell * 0.1, input.vSeed, time, edge);
    // uneasy when slow: the skin's light turns amber
    skin = mix(skin, SODIUM * dot(skin, vec3<f32>(0.5, 0.35, 0.15)) * 2.2, slow);
    skin += mix(EMBER_DEEP, EMBER_HOT, pulse * slow) * (busy * 0.6 + pulse * slow * 0.25 * edge + heart * (0.25 + edge * 0.5));
    var col = mix(charBody(input.vWorldPos, n), skin, power);
    // out of the fleet's sight (no heartbeat): the glow thins, as if it were a long way off
    col *= 1.0 - 0.6 * lost;
    // cordoned: shuttered, bars of dark across it
    let bars = step(0.5, fract(input.vWorldPos.y * 0.45));
    col *= 1.0 - cordon * (0.45 + 0.4 * bars);
    // dead: only a dull brick along its edges
    col += BRICK * edge * (1.0 - power) * 0.3;

    col = applyFog(col, input.fFogDistance);
    let faded = smoothstep(shaderUniforms.ceiling * 0.52, shaderUniforms.ceiling, input.vWorldPos.y) * shaderUniforms.lost;
    col = mix(col, scene.vFogColor.rgb, faded);
    col = applyBanks(col, input.vWorldPos, input.position.xy);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
