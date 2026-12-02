struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) vNormal: vec3<f32>,
    @location(1) vLocalPos: vec3<f32>,
    // how far down the tunnel the cell is, and what kind of cell it is
    @location(2) vDepth: f32,
    @location(3) vKind: f32,
    @location(4) vGlow: f32,
    @location(5) vRing: f32,
};
