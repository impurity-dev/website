// Babylon-style EXP2 fog driven by the scene uniforms Lite injects into every
// ShaderMaterial prelude. `scene.vFogInfos` is (mode, start, end, density).
fn fogExp2(distance: f32) -> f32 {
    let density = scene.vFogInfos.w;
    return clamp(exp2(-density * density * distance * distance * 1.4426950), 0.0, 1.0);
}

fn applyFog(color: vec3<f32>, distance: f32) -> vec3<f32> {
    return mix(scene.vFogColor.rgb, color, fogExp2(distance));
}

/** Fog as if `distance` were scaled — lets bright/elevated things punch through the murk. */
fn applyFogScaled(color: vec3<f32>, distance: f32, scale: f32) -> vec3<f32> {
    return applyFog(color, distance * scale);
}
