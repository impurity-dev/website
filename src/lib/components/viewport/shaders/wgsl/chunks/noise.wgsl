// WGSL has no function overloading, so the 3D variants carry a suffix to avoid
// colliding with the 2D `hash2` helpers declared by individual shaders.
fn hash3(p: vec3<f32>) -> f32 {
    return fract(sin(dot(p, vec3<f32>(12.9898, 78.233, 45.164))) * 43758.5453);
}

fn noise3(p: vec3<f32>) -> f32 {
    let i = floor(p);
    var f = fract(p);

    f = f * f * (3.0 - 2.0 * f);

    let h00 = hash3(i);
    let h10 = hash3(i + vec3<f32>(1.0, 0.0, 0.0));
    let h01 = hash3(i + vec3<f32>(0.0, 1.0, 0.0));
    let h11 = hash3(i + vec3<f32>(1.0, 1.0, 0.0));

    return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
}
