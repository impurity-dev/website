#include<arms-varyings>
#include<voxel>
#include<hash>
#include<come-in>

// The visitor's own arms (`engine/viewmodel`): placed in the view's space, not the world's, and
// drawn into the nearest sliver of the depth (reversed here: 1 is nearest), so no wall cuts them.
// They are built in as they come into view, elbow to fingertips (`form.ts`, whose numbers these
// are): `formed` seconds into it, `formLength` for the front to run the arm. How far along the
// arm a cube is rides in the free corner of its matrix.
const FORM_JITTER = 0.06;

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let along = input.world0.w;
    var built = Built(1.0, 0.0);
    if (shaderUniforms.formed < 1000.0) {
        let jitter = (hash2(input.world3.xz * 3.1 + vec2<f32>(input.world3.y)) - 0.5) * 2.0 * FORM_JITTER;
        built = comeIn(shaderUniforms.formed - (along * shaderUniforms.formLength + FORM_JITTER + jitter));
    }
    let local = (instanceWorld(input) * vec4<f32>(input.position * built.scale, 1.0)).xyz;
    let basis = mat3x3<f32>(shaderUniforms.axisX, shaderUniforms.axisY, shaderUniforms.axisZ);
    let p = shaderUniforms.origin + basis * local;

    var out: VertexOutput;
    out.vNormal = normalize(basis * input.normal);
    out.vLocalPos = input.position;
    out.vColour = input.instanceColor;
    out.vView = p;
    out.vAlong = along;
    out.vBurn = built.glow;
    out.position = vec4<f32>(p.xy * shaderUniforms.lens, (1.0 - 0.002 * p.z) * p.z, p.z);
    return out;
}
