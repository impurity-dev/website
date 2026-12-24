#include<voxel-varyings>
#include<voxel>

// What a volume round a target shows: its outline along the edges, and over it either a scan (bands of light
// sweeping up and down it, a fine grid, a flicker of readings) or an attack's (the outline hard and pulsing, ticks
// climbing it). Added over whatever is behind.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let colour = input.vData.xyz;
    let attack = input.vData.w;
    let lp = input.vLocalPos;
    // a volume is read up its own height; a body (its cubes), from its feet, in the world
    let span = shaderUniforms.span;
    let up = select(lp.y + 0.5, clamp((input.vWorldPos.y - span.x) / max(span.y, 0.001), 0.0, 1.0), span.y > 0.0);

    let outline = edgeMask(lp, 0.045);
    // scanned: two bands run up and down it, a grid in the glass, now and then a row of it flickers
    // a pulse runs up the figure and back down it, over and over
    let rise = abs(fract(time * 0.45) * 2.0 - 1.0);
    let band = smoothstep(0.12, 0.0, abs(rise - up)) + 0.35 * smoothstep(0.3, 0.0, abs(rise - up)) * (0.5 + 0.5 * sin(time * 9.0));
    let grid = step(0.94, fract(up * 22.0)) * 0.25 + step(0.95, fract((lp.x + lp.z) * 14.0)) * 0.2;
    let flick = step(0.97, fract(sin(floor(up * 30.0) * 12.9 + floor(time * 9.0) * 4.1) * 43758.5));
    let scanned = (0.06 + band * 0.9 + grid + flick * 0.5) + outline * 0.9;

    // attacked: the outline hard, pulsing; ticks climb its sides
    let pulse = 0.7 + 0.3 * sin(time * 16.0);
    let ticks = step(0.9, fract(up * 9.0 - time * 1.6)) * 0.45;
    let hit = 0.07 + outline * 1.4 * pulse + ticks;

    // laid over a person's own cubes it is lighter, so they are seen through it: a thin edge and a pulse, no fill
    let overBody = select(1.0, 0.3, span.y > 0.0);
    let amount = mix(scanned, hit, attack) * overBody;
    return vec4<f32>(colour * 1.5, clamp(amount * exp(-input.vFogDistance * 0.004), 0.0, 1.0));
}
