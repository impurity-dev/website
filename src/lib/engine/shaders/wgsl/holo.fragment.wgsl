#include<voxel-varyings>
#include<fog>

// What a hologram shows: rings that open, a turning many-sided figure and bars of readings, in
// its colour and the next one round, with scan lines and now and then a stutter.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let colour = input.vData.xyz;
    let own = fract(colour.x * 3.7 + colour.y * 11.3 + input.vWorldPos.y * 0.0001);
    // the sheet's own face: across (its z) and up, from the middle, in halves of its width
    var uv = vec2<f32>(input.vLocalPos.z, input.vLocalPos.y * input.vData.w) * 2.0;
    // now and then a row slips sideways
    let slip = step(0.985, fract(sin(floor(uv.y * 9.0) * 12.7 + floor(time * 7.0) * 3.1) * 43758.5));
    uv.x += slip * 0.18;

    let r = length(uv);
    let angle = atan2(uv.y, uv.x);
    let rings = smoothstep(0.86, 0.98, sin(r * 22.0 - time * 2.4)) * step(r, 0.9);
    let sides = cos(angle * 3.0 + time * 0.8 + own * 6.0) * 0.16 + 0.5;
    let figure = smoothstep(0.05, 0.0, abs(r - sides));
    let column = floor(uv.x * 7.0);
    let reading = 0.35 + 0.35 * sin(time * 1.3 + column * 1.9 + own * 20.0);
    let top = input.vData.w;
    let bars = step(abs(fract(uv.x * 7.0) - 0.5), 0.3) * step(uv.y, -top + reading) * step(1.05, top);
    let edge = step(0.96, abs(input.vLocalPos.z) * 2.0) + step(0.98, abs(input.vLocalPos.y) * 2.0);

    let lines = 0.7 + 0.3 * sin(input.vWorldPos.y * 5.0 - time * 9.0);
    let flicker = 0.85 + 0.15 * sin(time * 31.0 + own * 90.0);
    let amount = (0.09 + rings * 0.55 + figure * 0.9 + bars * 0.6 + edge * 0.5) * lines * flicker;
    let hue = mix(colour, colour.yzx, rings * 0.6 + bars);
    return vec4<f32>(hue * 1.6, clamp(amount * fogExp2(input.vFogDistance * 0.3), 0.0, 1.0));
}
