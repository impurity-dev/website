#include<wormhole-varyings>
#include<voxel>
#include<hash>

const LENGTH: f32 = 150.0;
const LIGHT_AT: f32 = 120.0;

fn wrapPositive(v: f32, size: f32) -> f32 {
    return v - size * floor(v / size);
}

// A tunnel built round the camera: rings of cells that stream toward it, each ring building
// and breaking apart in its own time, lightning across it, and a light at the far end that
// swells to fill the view. Cells sit in the tunnel's own frame (x right, y up, z ahead) and
// are carried to the world on the camera's axes each frame.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let base = m[3].xyz;
    let ring = input.world0.w;
    let kind = input.world2.w;
    let size = length(m[0].xyz);
    let amount = shaderUniforms.amount;

    var scale = size;
    var glow = 0.0;
    var z = base.z;
    var xy = base.xy;

    if (kind < 4.5) {
        // the wall: it streams toward the camera and wraps, and each ring builds and breaks in turn
        z = wrapPositive(base.z - shaderUniforms.scroll, LENGTH);
        let cycle = fract(time * (0.25 + ring * 0.5) + ring * 7.0);
        let alive = smoothstep(0.0, 0.22, cycle) * (1.0 - smoothstep(0.72, 1.0, cycle));
        let spread = 1.0 + (1.0 - alive) * 1.8;
        // the tunnel closes in round the camera as it forms
        xy = xy * spread * mix(1.8, 1.0, amount);
        let swirl = (1.0 - alive) * (ring - 0.5) * 3.0 + shaderUniforms.roll + z * 0.012 * shaderUniforms.twist;
        let c = cos(swirl);
        let s = sin(swirl);
        xy = vec2<f32>(xy.x * c - xy.y * s, xy.x * s + xy.y * c);
        scale = scale * alive * amount * smoothstep(1.0, 8.0, z) * (1.0 - smoothstep(LENGTH * 0.8, LENGTH, z));
        glow = 0.25 + (1.0 - alive) * 0.7;
    } else if (kind < 5.5) {
        // lightning: a jagged chain across the tunnel that is there for a moment and gone
        z = wrapPositive(base.z - shaderUniforms.scroll * 0.6, LENGTH);
        let beat = floor(time * 6.0 + ring * 23.0);
        let strike = step(0.8, hash2(vec2<f32>(beat, ring * 91.0)));
        let c = cos(shaderUniforms.roll);
        let s = sin(shaderUniforms.roll);
        xy = vec2<f32>(xy.x * c - xy.y * s, xy.x * s + xy.y * c);
        scale = scale * strike * amount * smoothstep(1.0, 8.0, z) * (1.0 - smoothstep(LENGTH * 0.8, LENGTH, z));
        glow = 3.0;
    } else {
        // the light at the end: it comes on, comes nearer, and swells until it is all there is
        let a = shaderUniforms.approach;
        z = mix(LIGHT_AT, 5.0, a * a);
        xy = xy * mix(1.0, 11.0, a * a * a);
        scale = scale * mix(1.0, 9.0, a * a * a) * smoothstep(0.0, 0.08, a);
        glow = 4.0;
    }

    let stretch = 1.0 + shaderUniforms.stretch * select(0.0, 1.0, kind < 4.5);
    let cube = input.position * vec3<f32>(scale, scale, scale * stretch);
    let local = vec3<f32>(xy.x, xy.y, z) + cube;
    let world = shaderUniforms.origin + shaderUniforms.right * local.x + shaderUniforms.up * local.y + shaderUniforms.forward * local.z;
    let worldPos = vec4<f32>(world, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vNormal = input.normal;
    out.vDepth = z / LENGTH;
    out.vKind = kind;
    out.vGlow = glow;
    out.vRing = ring;
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
