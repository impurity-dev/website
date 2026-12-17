#include<lattice-varyings>
#include<palette>
#include<voxel>
#include<fog>
#include<swell-light>
#include<watcher-skin>

// What each machine is doing, three entries for each, written by the city every frame:
// [3n] x = power (0 dead .. 1 running), y = slow (0..1), z = cordoned (0..1), w = out of the fleet's sight (0..1);
// [3n + 1] x = leads its group (0..1), y = heartbeat, z = job's progress, w = how busy;
// [3n + 2] x = how hot its hottest key is (0..1), y = the flash of a new crown (1 fading to 0).
// The last slot is the tower's rings, not a machine: [3n] x = terms lit, y = a new term's flash,
// z = lease epochs lit, w = the control plane has a leader.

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
    let state = podState[slot * 3u];
    let extra = podState[slot * 3u + 1u];
    let more = podState[slot * 3u + 2u];
    let hot = more.x;
    let flash = more.y;
    let leads = extra.x;
    let beat = extra.y;
    let job = extra.z;
    let busy = extra.w;
    let power = state.x;
    let slow = state.y;
    let cordon = state.z;
    let lost = state.w;
    let zone = zoneColour(input.vAlong);
    // the tower's rings: a segment lit for each term, and for each lease epoch; a new term flares them
    if (input.vKind > 16.5) {
        let lit = select(state.x, state.z, input.vKind > 17.5);
        let segment = input.vAlong * 24.0;
        if (floor(segment) >= lit * 24.0 - 0.01) { discard; }
        if (fract(segment) > 0.78) { discard; }
        var ring = mix(EMBER, vec3<f32>(1.0, 0.92, 0.6), state.y) * (1.2 + 2.2 * state.y) * (0.6 + 0.4 * state.w);
        ring = applyFog(ring, input.fFogDistance);
        return vec4<f32>(ring, 1.0);
    }
    // a crown is there only while its machine leads, and burns bright when it does; a new one flashes
    if (input.vKind > 10.5 && input.vKind < 11.5) {
        if (leads < 0.05) { discard; }
        let flare = 0.7 + 0.3 * sin(time * 2.4 + input.vSeed * 30.0);
        var crown = vec3<f32>(1.0, 0.92, 0.6) * (0.7 + 0.4 * flare) * leads;
        // only while it is new does it blaze
        crown += vec3<f32>(1.0, 0.8, 0.5) * 2.5 * flash * (0.5 + 0.5 * sin(time * 16.0)) * leads;
        crown = applyFog(crown, input.fFogDistance);
        return vec4<f32>(crown, 1.0);
    }
    // a job being made: a ring round the machine, filling as the work does
    if (input.vKind > 11.5 && input.vKind < 12.5) {
        if (job <= 0.0) { discard; }
        if (input.vAlong > job) { discard; }
        var ring = EMBER * (1.4 + 0.8 * sin(time * 5.0 + input.vSeed * 20.0));
        ring = applyFog(ring, input.fFogDistance);
        return vec4<f32>(ring, 1.0);
    }
    let core = input.vKind > 6.5;

    // a running machine wears the Watcher's skin (amber and uneasy when slow, its heart beating with
    // the machine's own heartbeat to the control plane); a dead one is char gone cold
    // a slow machine's glow stutters: it holds, then jumps, instead of breathing
    let stutter = select(0.5, fract(sin(floor(time * 7.0) * 12.9898 + input.vSeed * 78.233) * 43758.5453), slow > 0.5);
    let pulse = mix(0.5 + 0.5 * sin(time * 1.6 + input.vSeed * 40.0), stutter, slow);
    let heart = select(0.0, 0.5 + 0.3 * pulse + 1.4 * beat, core);
    // light swells over each shell in its own time; the heart's flash stays the machine's own
    let swell = swellLight(input.vWorldPos.y * 0.03, input.vWorldPos, input.vSeed, time);
    var skin = skinOf(input.vWorldPos, n, input.vWorldPos.y * 0.03 + swell * 0.1, input.vSeed, time, edge);
    // uneasy when slow: the skin's light turns amber
    skin = mix(skin, SODIUM * dot(skin, vec3<f32>(0.5, 0.35, 0.15)) * 2.2, slow);
    skin += mix(EMBER_DEEP, EMBER_HOT, pulse * slow) * (busy * 0.6 + pulse * slow * 0.25 * edge + heart * (0.25 + edge * 0.5));
    // a hot key: this machine runs hot and fast, as if it were taking everything
    skin += EMBER_HOT * hot * (0.5 + 0.5 * sin(time * 9.0 + input.vSeed * 30.0)) * (0.6 + edge);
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
