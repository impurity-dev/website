#include<field-varyings>
#include<hash>
#include<voxel>
#include<arch>

/** How brightly a breach smoulders until it is chosen. */
const DORMANT: f32 = 0.42;

// A portal is a tunnel of voxels: the grid inside the arch stays put (so the shape reads
// cleanly) while it sinks into a funnel toward a black eye, with spiral arms and
// ripples of depth pouring inward.
// Instance translation = (u, v, 0) in arch-local units; portal frame from uniforms.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let planar = m[3].xy;
    let id = hash2(planar * 3.17 + vec2<f32>(0.37, 0.91));
    let w = shaderUniforms.arch.x;
    let eye = vec2<f32>(0.0, shaderUniforms.arch.z);
    let energy = shaderUniforms.energy;

    let rel = planar - eye;
    let r = length(rel);
    let angle = atan2(rel.y, rel.x);
    let spin = shaderUniforms.spin;
    // three logarithmic arms winding into the eye
    let arms = pow(0.5 + 0.5 * sin(angle * 3.0 + log(r + 0.35) * 7.0 + spin), 4.0);
    let ripple = sin(r * 2.4 + shaderUniforms.flow);

    let well = 1.0 - smoothstep(0.0, w * 1.5, r);
    let depth = well * well * (4.5 + energy * 1.5) - ripple * 0.22 - arms * 0.35;

    let centre = shaderUniforms.portalCentre
        + shaderUniforms.portalRight * planar.x
        + vec3<f32>(0.0, planar.y, 0.0)
        - shaderUniforms.portalNormal * depth;
    let size = 0.72 + 0.28 * arms;
    let worldPos = vec4<f32>(centre + (m * vec4<f32>(input.position * size, 0.0)).xyz, 1.0);

    // black at the eye, brightest along the arms
    let horizon = smoothstep(0.7, 2.0, r);
    let lip = exp(-pow((r - 1.7) * 2.2, 2.0));
    // pale accents bloom to white much sooner, so even them out by luminance
    let luma = dot(shaderUniforms.accent, vec3<f32>(0.2126, 0.7152, 0.0722));
    let glow = (horizon * (0.05 + arms * 0.9) + lip * 0.9) * (0.55 / max(luma, 0.35)) * mix(DORMANT, 2.6, energy) * shaderUniforms.power;

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = normalize((m * vec4<f32>(input.normal, 0.0)).xyz);
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vColor = vec4<f32>(shaderUniforms.accent, glow + step(0.97, id) * arms * mix(0.15, 0.4, energy));
    out.vData = vec2<f32>(id, arms);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
