#include<voxel-varyings>
#include<fog>
#include<hash>

// What a sign shows, on both its faces: a dark enamelled panel, a tube round its edge, and its
// words as lit tubes with their glow on the panel (read from the blurred levels of the picture).
// `signState` holds, for each: its cell in the picture; its colour and how lit; how it
// flickers, its own number, and its size in the world.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let i = u32(input.vData.x + 0.5) * 3u;
    let cell = signState[i];
    let tint = signState[i + 1u];
    let more = signState[i + 2u];
    let local = input.vLocalPos;
    // a face read from either side: across runs the other way on the far one
    let face = abs(input.vNormal.z) > 0.5;
    let across = select(local.x, -local.x, input.vNormal.z > 0.0);
    let at = vec2<f32>(across + 0.5, 0.5 - local.y);
    let uv = mix(cell.xy, cell.zw, clamp(at, vec2<f32>(0.0), vec2<f32>(1.0)));
    let ink = textureSample(atlas, atlasSampler, uv).a;
    let near = textureSampleLevel(atlas, atlasSampler, uv, 3.0).a;
    let wide = textureSampleLevel(atlas, atlasSampler, uv, 5.0).a;

    // a tube that catches, and one out of step with every other
    var lit = tint.w;
    if (more.x > 0.5 && more.x < 1.5) {
        let t = fract(time / 7.3 + more.y);
        lit *= 1.0 - 0.75 * step(0.61, t) * step(t, 0.63);
    } else if (more.x > 1.5) {
        let t = fract(time / 2.9);
        lit *= 1.0 - 0.85 * step(0.37, t) * step(t, 0.41) - 0.65 * step(0.79, t) * step(t, 0.81);
    }
    let hum = 0.94 + 0.06 * sin(time * 43.0 + more.y * 17.0 + input.vWorldPos.y * 2.0);
    let colour = tint.xyz;

    var col = vec3<f32>(0.012, 0.015, 0.024) + colour * 0.03;
    if (face) {
        // how far in from the panel's edge, in the world's units
        let size = more.zw;
        let p = vec2<f32>(at.x, at.y) * size;
        let edge = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
        let thick = min(size.x, size.y);
        let tube = 1.0 - smoothstep(thick * 0.012, thick * 0.03, abs(edge - thick * 0.07));
        let halo = exp(-abs(edge - thick * 0.07) / (thick * 0.06));
        let core = smoothstep(0.35, 0.75, ink);
        col += colour * (tube * 1.7 + halo * 0.18) * lit * hum;
        col += colour * (near * 0.75 + wide * 0.6) * lit;
        col = mix(col, mix(colour, vec3<f32>(1.0), 0.45) * (0.12 + 2.1 * lit * hum), core);
        // rain beading on the glass
        col += colour * step(0.995, hash2(floor(p * 7.0) + vec2<f32>(0.0, floor(time * 2.0 - p.y)))) * 0.4 * lit;
    } else {
        col += colour * 0.16 * lit;
    }
    let roofed = clamp((shaderUniforms.clear - 0.5) * 2.0, 0.0, 1.0);
    // neon carries through the murk further than anything it hangs on
    col = applyFogScaled(col, input.vFogDistance, 0.6 * (1.0 - 0.95 * roofed));
    // signs glow through it a good way
    col = mix(col, applyBanks(col, input.vWorldPos, input.position.xy), 0.55 * (1.0 - roofed));
    return vec4<f32>(col, 1.0);
}
