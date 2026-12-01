struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vWorldPos: vec3<f32>,
    @location(2) vWave: f32,
    @location(3) vLocalPos: vec3<f32>,
    @location(4) fFogDistance: f32,
    // Whitewater where the sea slams into the monolith.
    @location(5) vFoam: f32,
};
