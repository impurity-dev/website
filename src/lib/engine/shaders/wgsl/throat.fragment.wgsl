#include<voxel-varyings>
#include<watcher-skin>

// The great mouth's throat, in the Watcher's skin: char that smoulders, heat washing down it and
// squeezing inward as it swallows. It opens out from its middle (`open`, 0 to 1).
const GULLET = 0.14;

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let open = shaderUniforms.open;
    let uv = input.vLocalPos.xz * 2.0;
    let r = length(uv) / max(open, 0.001);
    if (open <= 0.0 || r > 1.0) {
        discard;
    }
    let time = shaderUniforms.time;
    // a gullet that smoulders: heat washing down it, inward as it swallows, and embers waking in the char
    let depth = log(max(r, 0.01)) * 24.0 + time * 3.2;
    let down = smoothstep(GULLET, 0.55, r);
    let wash = pow(0.5 + 0.5 * sin(depth * 0.6), 3.0);
    let wake = noise3(vec3<f32>(uv * 7.0, time * 0.4));
    let glow = exp(-abs(r - 0.3) * 9.0);
    var colour = vec3<f32>(0.004, 0.001, 0.002) + EMBER_DEEP * (0.08 + 0.7 * wash * wake * wake) * (1.0 - 0.7 * r);
    colour += EMBER_HOT * glow * 0.1;
    colour *= down * (1.0 - 0.6 * smoothstep(0.75, 1.0, r));
    return vec4<f32>(colour, 1.0);
}
