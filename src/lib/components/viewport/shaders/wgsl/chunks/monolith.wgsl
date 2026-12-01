// Where the structures meet the sea, shared by everything on either side of that line.
// Requires custom uniforms `shore0`..`shore5` (vec4: centre x, centre z, radius), the
// footings of the tower and the five districts. Mirrors citadel.ts.

fn footing(xz: vec2<f32>, circle: vec4<f32>) -> f32 {
    return distance(xz, circle.xy) - circle.z;
}

/** Signed distance on the ground plane to the footings (negative inside them). */
fn shoreDistance(xz: vec2<f32>) -> f32 {
    return min(
        min(min(footing(xz, shaderUniforms.shore0), footing(xz, shaderUniforms.shore1)),
            min(footing(xz, shaderUniforms.shore2), footing(xz, shaderUniforms.shore3))),
        min(footing(xz, shaderUniforms.shore4), footing(xz, shaderUniforms.shore5))
    );
}

/** 1 along the lines where the tower's roots run out from it, 0 between them. */
fn rootStrength(xz: vec2<f32>) -> f32 {
    let angle = atan2(xz.y, xz.x);
    let wander = sin(length(xz) * 0.11) * 1.6 + sin(length(xz) * 0.037 + angle * 2.0) * 1.2;
    return pow(max(cos(angle * 13.0 + wander), 0.0), 10.0);
}
