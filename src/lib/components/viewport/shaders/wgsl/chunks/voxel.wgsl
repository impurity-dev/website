// Shared helpers for unit-cube voxels.

/** Feathered mask that is 1 along the cube's edges and 0 across its faces. */
fn edgeMask(lp: vec3<f32>, width: f32) -> f32 {
    let e = 0.5 - width;
    let ex = smoothstep(e - 0.02, e + 0.02, abs(lp.x));
    let ey = smoothstep(e - 0.02, e + 0.02, abs(lp.y));
    let ez = smoothstep(e - 0.02, e + 0.02, abs(lp.z));
    return clamp(ex + ey + ez - 1.0, 0.0, 1.0);
}

/** Instance world matrix from Lite's injected thin-instance columns. */
fn instanceWorld(input: VertexInput) -> mat4x4<f32> {
    return mat4x4<f32>(input.world0, input.world1, input.world2, input.world3);
}
