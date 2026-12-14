#include<voxel-varyings>
#include<ocean-wave>
#include<voxel>

const GRAVITY: f32 = 9.8;

// Each spray voxel is a GPU particle with a fixed emitter on the monolith's perimeter.
// instanceColor = (outward normal x, outward normal z, seed, speed lane).
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let finalWorld = instanceWorld(input);
    let emitter = finalWorld[3].xyz;
    let normal = input.instanceColor.xy;
    let seed = input.instanceColor.z;
    let lane = input.instanceColor.w;

    // Loop forever: each cycle is one throw, launched by whatever the sea was doing at launch.
    let period = 1.3 + seed * 1.1;
    let life = fract(time / period + seed * 13.7);
    let age = life * period;
    let launch = oceanSurface(emitter.xz, time - age);
    // only crashing crests throw spray
    // ground coming up throws spray whatever the sea is doing (`ground`: 1 for that pool, 0 for the sea's)
    let energy = max(smoothstep(1.6, 4.2, launch.x), shaderUniforms.ground);

    let upSpeed = (5.0 + seed * 9.0) * energy;
    let outSpeed = 0.8 + lane * 3.2;
    let tangent = vec2<f32>(-normal.y, normal.x) * (seed - 0.5) * 2.0;
    var center = vec3<f32>(emitter.x, launch.x, emitter.z);
    center.x += (normal.x * outSpeed + tangent.x) * age;
    center.z += (normal.y * outSpeed + tangent.y) * age;
    center.y += upSpeed * age - 0.5 * GRAVITY * age * age;

    let size = shaderUniforms.voxelSize * energy * (1.0 - life * life);
    let worldPos = vec4<f32>(center + input.position * size, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vData = vec4<f32>(energy, life, seed, shaderUniforms.ground);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
