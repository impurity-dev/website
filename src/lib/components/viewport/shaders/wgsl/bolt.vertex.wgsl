#include<voxel-varyings>
#include<voxel>

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let finalWorld = instanceWorld(input);
    // a fading bolt thins to nothing; dimming alone would leave a black chain in the sky
    let thickness = smoothstep(0.02, 0.4, shaderUniforms.intensity);
    let worldPos = finalWorld * vec4<f32>(input.position * thickness, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = input.normal;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vData = vec4<f32>(0.0);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
