struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vWorldPos: vec3<f32>,
    @location(2) vLocalPos: vec3<f32>,
    @location(3) vFogDistance: f32,
};
