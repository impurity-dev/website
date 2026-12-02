struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vWorldPos: vec3<f32>,
    @location(2) vLocalPos: vec3<f32>,
    @location(3) fFogDistance: f32,
    // how far along its structure the cell is, 0 root .. 1 far end
    @location(4) vAlong: f32,
    @location(5) vKind: f32,
    @location(6) vSeed: f32,
};
