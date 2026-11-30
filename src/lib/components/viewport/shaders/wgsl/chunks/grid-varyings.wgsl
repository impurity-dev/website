struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vUv: vec2<f32>,
    @location(1) vHeight: f32,
    @location(2) vPos: vec3<f32>,
};
