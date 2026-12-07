#include<voxel-varyings>
#include<hash>
#include<voxel>

/** Wrap `v` into [0, size). */
fn wrapPositive(v: f32, size: f32) -> f32 {
    return v - size * floor(v / size);
}

// Rain falls through a box that travels with the camera; every streak wraps
// within it, so it is always raining wherever you are.
// rainBox = (radius, height, below, speed).
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let box = shaderUniforms.rainBox;
    let finalWorld = instanceWorld(input);
    let seed = finalWorld[3].xyz;
    let id = hash2(seed.xz);
    let speed = box.w * (0.8 + id * 0.4);
    let cam = shaderSystem.cameraPosition;
    let size = 2.0 * box.x;

    let x = wrapPositive(seed.x + shaderUniforms.rainWind.x * time - cam.x, size) - box.x;
    let z = wrapPositive(seed.z + shaderUniforms.rainWind.y * time - cam.z, size) - box.x;
    let y = wrapPositive(seed.y - speed * time, box.y) - box.z;
    let center = vec3<f32>(cam.x + x, cam.y + y, cam.z + z);

    // Fade out at the box edges and below the waterline.
    let edge = 1.0 - smoothstep(box.x * 0.8, box.x, max(abs(x), abs(z)));
    let dry = smoothstep(-3.0, 0.0, center.y);
    // drops close to the lens thin out and shorten so they never read as bars
    let near = smoothstep(2.0, 24.0, distance(center, cam));
    let shape = vec3<f32>(0.15 + 0.85 * near, 0.45 + 0.55 * near, 0.15 + 0.85 * near);
    // nothing falls under a roof: `roofAt` is its middle (x, z) and which way it runs, `roofSize`
    // half its length, half its width and how high it is (no roof: all zero)
    let rel = center.xz - shaderUniforms.roofAt.xy;
    let axis = shaderUniforms.roofAt.zw;
    let roof = shaderUniforms.roofSize;
    let covered = abs(dot(rel, axis)) < roof.x && abs(dot(rel, vec2<f32>(-axis.y, axis.x))) < roof.y && center.y < roof.z;
    let local = input.position * shape * edge * dry * select(1.0, 0.0, covered);
    let worldPos = vec4<f32>(center + (finalWorld * vec4<f32>(local, 0.0)).xyz, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vData = vec4<f32>(id, 0.0, 0.0, 0.0);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
