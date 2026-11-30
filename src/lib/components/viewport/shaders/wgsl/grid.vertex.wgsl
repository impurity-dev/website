#include<grid-varyings>

// Hash function (pseudo-random per cell)
fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453123);
}

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;

    // snap UV into "cells"
    let cell = floor(input.uv * 50.0);

    // ===== GLOBAL TRAVELING WAVE =====
    let wave = sin((cell.x + time * 1.5) * 0.6) + cos((cell.y + time * 1.2) * 0.6);

    // ===== RANDOM PER-CELL OFFSET =====
    let rand = hash2(cell);

    // combine wave + randomness, then sharpen into more "blocky steps"
    var height = wave * 0.8 + rand * 0.6;
    height = floor(height * 4.0) / 4.0;

    // ===== APPLY HEIGHT ONLY PER CELL =====
    var p = input.position;
    // keep blocks disjoint but aligned
    p.y += height * 1.2;
    // optional: slight separation pulse (feels mechanical)
    p.y += step(0.5, rand) * sin(time + rand * 10.0) * 0.1;

    var out: VertexOutput;
    out.vUv = input.uv;
    out.vHeight = height;
    out.vPos = (shaderSystem.world * vec4<f32>(p, 1.0)).xyz;
    out.position = shaderSystem.worldViewProjection * vec4<f32>(p, 1.0);
    return out;
}
