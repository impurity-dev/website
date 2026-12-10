struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vLocalPos: vec3<f32>,
    @location(2) vColour: vec4<f32>,
    @location(3) vView: vec3<f32>,
    /** 0 at the elbow .. 1 at the fingertips. */
    @location(4) vAlong: f32,
    /** How bright the build still burns on this cube. */
    @location(5) vBurn: f32,
};
