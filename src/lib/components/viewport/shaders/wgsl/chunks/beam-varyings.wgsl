struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vWorldPos: vec3<f32>,
    // How far along the beam from its source, 0..1.
    @location(2) vAlong: f32,
    @location(3) vFogDistance: f32,
};
