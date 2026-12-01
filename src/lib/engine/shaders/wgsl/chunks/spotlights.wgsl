// Searchlights falling on the world. Requires custom uniforms `spot0`..`spot4`
// (vec4: centre, radius) and `spotTint0`..`spotTint4` (vec4: rgb).

fn spotPool(p: vec3<f32>, footing: vec4<f32>, tint: vec4<f32>) -> vec3<f32> {
    if (footing.w <= 0.0) {
        return vec3<f32>(0.0);
    }
    let q = distance(p, footing.xyz) / footing.w;
    // a soft middle with a harder bright rim, like a lamp through a lens
    let body = 1.0 - smoothstep(0.35, 1.0, q);
    let rim = smoothstep(0.66, 0.84, q) * (1.0 - smoothstep(0.84, 1.0, q));
    return tint.rgb * (body + rim * 1.2);
}

fn searchLight(p: vec3<f32>) -> vec3<f32> {
    return spotPool(p, shaderUniforms.spot0, shaderUniforms.spotTint0)
        + spotPool(p, shaderUniforms.spot1, shaderUniforms.spotTint1)
        + spotPool(p, shaderUniforms.spot2, shaderUniforms.spotTint2)
        + spotPool(p, shaderUniforms.spot3, shaderUniforms.spotTint3)
        + spotPool(p, shaderUniforms.spot4, shaderUniforms.spotTint4);
}
