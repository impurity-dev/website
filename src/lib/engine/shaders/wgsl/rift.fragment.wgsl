#include<voxel-varyings>

// The inside of the green portal: not voxels but light. Arms of our green wind down into it,
// rings run in toward its middle as if down a well, and its core burns white-green; it opens
// out from the middle (`riftForm`, 0 to 1). Over 1, so the bloom makes it glow.
const RIFT_GREEN = vec3<f32>(0.15, 1.0, 0.4);

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let form = shaderUniforms.riftForm;
    let uv = input.vLocalPos.xz * 2.0;
    let r = length(uv);
    if (form <= 0.0 || r > form) {
        discard;
    }
    let time = shaderUniforms.time;
    let across = r / max(form, 0.001);
    let bearing = atan2(uv.y, uv.x);
    // down a well: the deeper toward the middle, the faster things run in
    let depth = log(max(across, 0.02));
    let rings = pow(0.5 + 0.5 * sin(depth * 9.0 + time * 6.0), 3.0);
    let arms = pow(0.5 + 0.5 * sin(bearing * 5.0 - depth * 6.0 - time * 2.5), 4.0);
    let core = exp(-across * 7.0);
    let rim = smoothstep(0.8, 1.0, across);
    // deep and dark between the arms, the arms and rings bright, a hot point at the bottom
    var colour = vec3<f32>(0.0, 0.05, 0.03) + RIFT_GREEN * (2.2 * arms + 0.9 * rings * arms + 0.25 * rings) + RIFT_GREEN * core * 3.0 + vec3<f32>(0.5, 1.0, 0.7) * pow(core, 3.0) * 2.0;
    colour = mix(colour, RIFT_GREEN * 0.6, rim * 0.5);
    return vec4<f32>(colour, 1.0);
}
