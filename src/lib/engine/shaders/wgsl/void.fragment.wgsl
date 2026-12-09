#include<voxel-varyings>

// The black hole under the street: nothing at all at its heart, a ring of light bent round the
// edge of that nothing, and the city's red dragged round and in on spiral arms. It opens out from
// its middle (`voidForm`, 0 to 1). Over 1, so the bloom makes the ring burn.
const HEART = 0.36;

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let form = shaderUniforms.voidForm;
    let uv = input.vLocalPos.xz * 2.0;
    let r = length(uv) / max(form, 0.001);
    if (form <= 0.0 || r > 1.0) {
        discard;
    }
    if (r < HEART) {
        return vec4<f32>(0.0, 0.0, 0.0, 1.0);
    }
    let time = shaderUniforms.time;
    let bearing = atan2(uv.y, uv.x);
    let depth = log(r);
    let arms = pow(0.5 + 0.5 * sin(bearing * 3.0 + depth * 11.0 - time * 2.2), 3.0);
    let fine = pow(0.5 + 0.5 * sin(bearing * 11.0 + depth * 31.0 - time * 6.0), 6.0);
    let ring = exp(-abs(r - HEART - 0.03) * 38.0);
    let heat = exp(-(r - HEART) * 4.0);
    var colour = vec3<f32>(0.9, 0.05, 0.12) * (arms * 1.6 + fine * 0.8) * heat;
    colour += vec3<f32>(1.0, 0.75, 0.7) * ring * 3.5;
    colour += vec3<f32>(0.2, 0.0, 0.08) * (1.0 - smoothstep(0.7, 1.0, r));
    return vec4<f32>(colour, 1.0);
}
