// Where the structures meet the sea, shared by everything on either side of that line.
// Requires custom uniforms `shore0`..`shore9` (vec4: centre x, centre z, radius), the
// footings of the ten wards' megaliths. Mirrors citadel.ts.

fn footing(xz: vec2<f32>, circle: vec4<f32>) -> f32 {
    return distance(xz, circle.xy) - circle.z;
}

/** Signed distance on the ground plane to the footings (negative inside them). */
fn shoreDistance(xz: vec2<f32>) -> f32 {
    return min(
        min(min(min(footing(xz, shaderUniforms.shore0), footing(xz, shaderUniforms.shore1)),
                min(footing(xz, shaderUniforms.shore2), footing(xz, shaderUniforms.shore3))),
            min(min(footing(xz, shaderUniforms.shore4), footing(xz, shaderUniforms.shore5)),
                min(footing(xz, shaderUniforms.shore6), footing(xz, shaderUniforms.shore7)))),
        min(footing(xz, shaderUniforms.shore8), footing(xz, shaderUniforms.shore9))
    );
}

/** 1 along the lines where the tower's roots run out from it, 0 between them. */
fn rootStrength(xz: vec2<f32>) -> f32 {
    // the footings are many and none is the root of the rest, so no roots are drawn
    return 0.0;
}
