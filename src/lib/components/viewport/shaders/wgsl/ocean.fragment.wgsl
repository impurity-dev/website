#include<ocean-varyings>
#include<fog>

fn hash2(p: vec2<f32>) -> f32 {
    return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}

fn edgeMask(lp: vec3<f32>, width: f32) -> f32 {
    let e = 0.5 - width;
    // smoothstep instead of step — feathers the edge over ~0.02 units
    let ex = smoothstep(e - 0.02, e + 0.02, abs(lp.x));
    let ey = smoothstep(e - 0.02, e + 0.02, abs(lp.y));
    let ez = smoothstep(e - 0.02, e + 0.02, abs(lp.z));
    return clamp(ex + ey + ez - 1.0, 0.0, 1.0);
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let n = normalize(input.vNormal);
    let edge = edgeMask(input.vLocalPos, 0.06);

    // ---- wave + instance identity ----
    let waveT = clamp((input.vWave + 1.0) * 0.5, 0.0, 1.0);
    let id = hash2(floor(input.vWorldPos.xz * 0.5));
    let pulse = sin(time * 2.0 + id * 6.28318) * 0.5 + 0.5;

    // ---- base metal (face-aware) ----
    let topness = max(0.0, n.y);
    var metalBase = mix(
        vec3<f32>(0.08, 0.10, 0.12),
        vec3<f32>(0.14, 0.17, 0.20),
        topness
    );
    let tint = mix(vec3<f32>(0.05, 0.10, 0.18), vec3<f32>(0.10, 0.06, 0.14), id);
    metalBase += tint * 0.08;

    // ---- diffuse + specular ----
    let sunDir = normalize(vec3<f32>(0.5, 1.0, 0.3));
    let diff = max(dot(n, sunDir), 0.0) * 0.5 + 0.15;
    let viewDir = normalize(vec3<f32>(0.3, 1.0, 0.6));
    let halfVec = normalize(sunDir + viewDir);
    let spec = pow(max(dot(n, halfVec), 0.0), 120.0);
    let rimSpec = pow(max(dot(n, halfVec), 0.0), 12.0) * 0.08;
    let specColor = vec3<f32>(0.7, 0.85, 1.0) * (spec * 0.9 + rimSpec) * topness;

    // ---- water sheen on top ----
    let sheen = pow(max(dot(n, vec3<f32>(0.0, 1.0, 0.0)), 0.0), 6.0) * 0.12;
    let waterTint = vec3<f32>(0.10, 0.35, 0.60) * sheen * (0.5 + waveT * 0.5);

    var glowColor = mix(shaderUniforms.glowDeep, shaderUniforms.glowMid, waveT);
    glowColor = mix(glowColor, shaderUniforms.glowCrest, smoothstep(0.65, 1.0, waveT));
    let glowIntensity = (0.6 + pulse * 0.4) * (0.4 + waveT * 0.8);
    let edgeGlow = glowColor * edge * glowIntensity * 2.5;

    // ---- compose ----
    var col = metalBase * diff;
    col += edgeGlow;
    col += specColor;
    col += waterTint;

    col = col / (col + 0.6);
    col = pow(col, vec3<f32>(0.9));

    // ---- EXP2 fog ----
    col = applyFog(col, input.fFogDistance);

    return vec4<f32>(col, 1.0);
}
