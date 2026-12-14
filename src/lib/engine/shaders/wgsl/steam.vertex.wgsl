#include<voxel-varyings>
#include<voxel>

// A puff of steam (`engine/effects/steam.ts`): its seeds are in the translation (moment in the
// cycle, way of spreading, size). It rises, drifts and swells over its life, and is turned to
// face the eyes, a flat disc (the box's depth is dropped).
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let m = instanceWorld(input);
    let seed = m[3].xyz;
    let shape = shaderUniforms.steamShape;
    let life = shape.x;
    let t = fract(shaderUniforms.time / life + seed.x);
    let angle = seed.y * 6.2831;
    let spread = vec3<f32>(cos(angle), 0.0, sin(angle)) * shape.z * 0.5 * t;
    let drift = vec3<f32>(shaderUniforms.steamDrift.x, 0.0, shaderUniforms.steamDrift.y) * t * life;
    // it rises fast off the pot and slows as it cools
    let up = shape.y * (1.0 - (1.0 - t) * (1.0 - t));
    let centre = shaderUniforms.steamAt + spread + drift + vec3<f32>(0.0, up, 0.0);
    let grow = shape.z * (0.35 + 1.1 * t) * (0.7 + 0.6 * seed.z);
    let viewM = shaderSystem.view;
    let right = vec3<f32>(viewM[0][0], viewM[1][0], viewM[2][0]);
    let upward = vec3<f32>(viewM[0][1], viewM[1][1], viewM[2][1]);
    let worldPos = vec4<f32>(centre + (right * input.position.x + upward * input.position.y) * grow, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (viewM * worldPos).z;
    out.vData = vec4<f32>(t, seed.z, seed.y, 0.0);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
