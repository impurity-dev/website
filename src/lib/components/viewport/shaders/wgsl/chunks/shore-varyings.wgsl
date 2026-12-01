struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vWorldPos: vec3<f32>,
    @location(2) vLocalPos: vec3<f32>,
    @location(3) vFogDistance: f32,
    // Per-voxel data; meaning depends on the shader (e.g. voxel centre, energy).
    @location(4) vData: vec4<f32>,
    // The sea beneath this voxel right now: surface height, surf strength.
    @location(5) vTide: vec2<f32>,
};
