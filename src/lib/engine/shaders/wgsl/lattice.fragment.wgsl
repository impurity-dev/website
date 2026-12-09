#include<lattice-varyings>
#include<palette>
#include<voxel>
#include<fog>
#include<swell-light>
#include<turn>

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.05);
    // the calm world's light, or the angry one's where the change has reached
    let anger = angerAt(input.vWorldPos);
    let accent = mix(shaderUniforms.calmAccent.rgb, shaderUniforms.accent.rgb, anger);

    // the world's own dark stone, lit smoothly from above: no per-cell variation at all
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let diff = max(dot(n, sunDir), 0.0) * 0.5 + 0.18;
    var col = vec3<f32>(0.026, 0.019, 0.024) * diff * 3.0;

    // the lattice glows along its cell edges, and light swells through each structure from
    // its root to its far end
    let swell = swellLight(input.vAlong, input.vWorldPos, input.vSeed, time);
    let tendril = input.vKind > 1.5 && input.vKind < 2.5;
    let ribs = select(0.55, 1.0, input.vKind > 0.5 && input.vKind < 1.5);
    let drift = select(1.0, 0.8, input.vKind > 2.5);
    col += accent * edge * (0.14 + 0.95 * swell) * ribs * drift;
    // on a crest the whole cube takes the light, a tendril's most of all
    col += accent * (0.035 * (1.0 - input.vAlong) + swell * select(0.07, 0.2, tendril));

    // a door: its own colour, light chasing round its frame, its mouth rippling, brighter as it is reached for
    if (input.vKind > 3.5) {
        let which = u32(clamp(floor(input.vSeed * 5.0), 0.0, 4.0));
        var tint = shaderUniforms.tint0;
        if (which == 1u) { tint = shaderUniforms.tint1; }
        if (which == 2u) { tint = shaderUniforms.tint2; }
        if (which == 3u) { tint = shaderUniforms.tint3; }
        if (which == 4u) { tint = shaderUniforms.tint4; }
        let chase = pow(0.5 + 0.5 * sin(input.vAlong * 18.8496 - time * 2.2), 3.0);
        let wave = 0.5 + 0.5 * sin(input.vAlong * 14.0 - time * 1.4);
        let film = input.vKind > 4.5;
        let level = select(0.35 + 0.9 * chase, 0.12 + 0.55 * wave, film);
        col = tint.rgb * level * (1.0 + 2.2 * tint.a) + tint.rgb * edge * 0.9;
    }

    // a way between wards: its own colour, a light carried along it, dimmed with the skin's power
    if (input.vKind > 7.5 && input.vKind < 10.5) {
        let canal = input.vKind > 8.5 && input.vKind < 9.5;
        let span = input.vKind > 9.5;
        var way = vec3<f32>(1.0, 0.7, 0.3);
        if (canal) { way = vec3<f32>(0.1, 0.55, 1.0); }
        if (span) { way = vec3<f32>(0.78, 0.5, 1.0); }
        // ground we made ourselves (a skin whose light the turn leaves alone) is lit in our colour
        if (distance(shaderUniforms.calmAccent.rgb, shaderUniforms.accent.rgb) < 0.01) { way = accent * 1.4; }
        let carried = pow(0.5 + 0.5 * sin(input.vAlong * 70.0 - time * 1.1), 6.0);
        col = way * (0.05 + edge * 0.5 + 0.45 * carried) * shaderUniforms.power;
    }

    // a slot of keys, in the colour of the shard that holds it, white while it is being moved
    if (input.vKind > 12.5 && input.vKind < 13.5) {
        var shard = vec3<f32>(0.1, 0.62, 1.0);
        if (input.vAlong > 0.25) { shard = vec3<f32>(1.0, 0.62, 0.12); }
        if (input.vAlong > 0.75) { shard = vec3<f32>(0.3, 1.0, 0.4); }
        let moving = input.vSeed > 0.5;
        let flare = 0.6 + 0.4 * sin(time * 7.0);
        col = shard * (0.25 + edge * 0.9) + select(vec3<f32>(0.0), vec3<f32>(1.0, 0.95, 0.8) * flare * (0.4 + edge), moving);
    }

    // the visitor: a dark coat edged in its own colour, and a visor that burns
    if (input.vKind > 13.5) {
        let tint = shaderUniforms.tint0.rgb;
        let visor = input.vKind > 14.5;
        col = vec3<f32>(0.03, 0.03, 0.04) + tint * edge * 0.9 + tint * (0.12 + 0.1 * input.vAlong);
        if (visor) { col = mix(tint, vec3<f32>(1.0), 0.6) * 2.4; }
    }

    // the front of the change burns along every edge as it passes
    col += vec3<f32>(1.0, 0.18, 0.3) * turnEdge(input.vWorldPos) * (0.08 + edge * 1.4);

    // the build's front: each cube burns bright along its edges as it comes in, then cools
    col += vec3<f32>(0.45, 0.9, 1.0) * input.vBuilt * (0.3 + edge * 2.4);

    col = applyFog(col, input.fFogDistance);
    // the heights are lost in the cloud: they give themselves to the fog before they are seen
    let lost = smoothstep(shaderUniforms.ceiling * 0.52, shaderUniforms.ceiling, input.vWorldPos.y) * shaderUniforms.lost;
    col = mix(col, scene.vFogColor.rgb, lost);
    col = applyBanks(col, input.vWorldPos, input.position.xy);
    return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}
