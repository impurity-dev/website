struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vWorldPos: vec3<f32>,
    @location(2) vLocalPos: vec3<f32>,
    @location(3) vFogDistance: f32,
    // rgb = albedo / emissive colour, a = emission after animation.
    @location(4) vColor: vec4<f32>,
    // x = per-voxel id hash, y = breathing crest (0..1).
    @location(5) vData: vec2<f32>,
};
