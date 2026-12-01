// The light the gates and the eye throw down onto whatever lies before them. Requires
// custom uniforms `door0`..`door4` (vec4: rgb light, z of the gate), `doorX0`..`doorX4`
// (x of each gate's face) and `eyeGlow` (0..1).

/** The tower's face, where the eye looks out from. */
const EYE_FACE: f32 = -8.5;

fn doorStreak(p: vec3<f32>, door: vec4<f32>, face: f32) -> vec3<f32> {
    // positive out in front of the gate; nothing behind it
    let out = face - p.x;
    let reach = max(out, 0.0);
    let across = (p.z - door.w) / (2.2 + reach * 0.16);
    return door.rgb * exp(-across * across - reach / 18.0) * smoothstep(-5.0, -2.0, out);
}

/** Coloured light reaching `p`. */
fn doorSpill(p: vec3<f32>) -> vec3<f32> {
    var light = doorStreak(p, shaderUniforms.door0, shaderUniforms.doorX0)
        + doorStreak(p, shaderUniforms.door1, shaderUniforms.doorX1)
        + doorStreak(p, shaderUniforms.door2, shaderUniforms.doorX2)
        + doorStreak(p, shaderUniforms.door3, shaderUniforms.doorX3)
        + doorStreak(p, shaderUniforms.door4, shaderUniforms.doorX4);
    // the eye lays a long red path across the water
    let out = EYE_FACE - p.x;
    let reach = max(out, 0.0);
    let path = p.z / (1.6 + reach * 0.07);
    light += CRIMSON * exp(-path * path - reach / 70.0) * 0.4 * shaderUniforms.eyeGlow * smoothstep(-6.0, -2.0, out);
    return light;
}
