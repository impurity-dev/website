#include<voxel-varyings>

// The great mouth's throat: black at the bottom of it, ridged wet flesh going down into that,
// the ridges squeezing inward as it swallows. It opens out from its middle (`open`, 0 to 1).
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
    let bearing = atan2(uv.y, uv.x);
    let fold = sin(bearing * 9.0 + sin(bearing * 4.0 + time * 0.7) * 1.5);
    let ridge = pow(0.5 + 0.5 * sin(log(max(r, 0.01)) * 24.0 + time * 3.2 + fold * 1.3), 3.0);
    let down = smoothstep(GULLET, 0.55, r);
    let glow = exp(-abs(r - 0.3) * 9.0);
    var colour = vec3<f32>(0.05, 0.0, 0.01) + vec3<f32>(0.42, 0.015, 0.04) * ridge * (1.0 - 0.7 * r);
    colour += vec3<f32>(0.9, 0.08, 0.05) * glow * (0.5 + 0.5 * ridge);
    colour *= down * (1.0 - 0.6 * smoothstep(0.75, 1.0, r));
    return vec4<f32>(colour, 1.0);
}
