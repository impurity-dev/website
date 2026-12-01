#include<sky-varyings>

// Infinite-distance skybox: the cube is re-centred on the camera every frame and
// pinned to the reverse-Z far plane (depth 0) so it never occludes the scene.
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let worldPos = input.position + shaderSystem.cameraPosition;
    let clip = shaderSystem.viewProjection * vec4<f32>(worldPos, 1.0);

    var out: VertexOutput;
    out.vDirection = input.position;
    out.position = vec4<f32>(clip.xy, 0.0, clip.w);
    return out;
}
