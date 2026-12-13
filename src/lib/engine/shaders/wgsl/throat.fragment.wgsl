#include<voxel-varyings>

// The great mouth's throat, as the Watcher's face is drawn: black, with thin red contour rings
// going down into it, squeezing inward as it swallows. No flesh. It opens out from its middle
// (`open`, 0 to 1).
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
    // contour rings, evenly spaced in depth, drawn inward as it swallows
    let depth = log(max(r, 0.01)) * 24.0 + time * 3.2;
    let ring = 1.0 - smoothstep(0.0, 0.1, abs(fract(depth / 6.2831853) - 0.5) - 0.44);
    let down = smoothstep(GULLET, 0.55, r);
    let glow = exp(-abs(r - 0.3) * 9.0);
    var colour = vec3<f32>(0.004, 0.0, 0.002) + vec3<f32>(0.7, 0.03, 0.05) * ring * (1.0 - 0.7 * r);
    colour += vec3<f32>(0.9, 0.08, 0.05) * glow * 0.12;
    colour *= down * (1.0 - 0.6 * smoothstep(0.75, 1.0, r));
    return vec4<f32>(colour, 1.0);
}
