// Lightning flash lighting. Requires custom uniforms `flash` (f32) and `flashPos` (vec3).
// Cold violet-white, the one clean colour in the city.
const FLASH_COLOR = vec3<f32>(0.78, 0.72, 1.0);

/** Flash illumination at `worldPos`: a sky-wide wash plus a bright pool near the strike. */
fn flashLight(worldPos: vec3<f32>) -> f32 {
    let d = distance(worldPos.xz, shaderUniforms.flashPos.xz);
    return shaderUniforms.flash * (0.25 + 0.75 * exp(-d * 0.05));
}
