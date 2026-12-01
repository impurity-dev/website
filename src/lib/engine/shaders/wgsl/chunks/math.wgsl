// WGSL already provides `saturate` for scalars and vectors, so only the
// helpers it lacks live here.
fn remap(v: f32, minA: f32, maxA: f32, minB: f32, maxB: f32) -> f32 {
    return mix(minB, maxB, (v - minA) / (maxA - minA));
}
