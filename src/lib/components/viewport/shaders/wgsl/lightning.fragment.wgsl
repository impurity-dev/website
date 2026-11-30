#include<lightning-varyings>
#include<fbm>
#include<fog>

const STEPS: i32 = 64;

// ----------------------------------------------------
// STRONG CLOUD SHAPE
// ----------------------------------------------------
fn density(p: vec3<f32>) -> f32 {
    let q = p * 0.004;

    var n = fbm(q + vec3<f32>(0.0, shaderUniforms.time * 0.03, 0.0));

    // domain breakup
    n += fbm(q * 2.0 + 10.0) * 0.5;
    n += fbm(q * 4.0 + 20.0) * 0.25;

    // sharp contrast shaping
    return smoothstep(0.52, 0.68, n);
}

// ----------------------------------------------------
// BOX INTERSECTION
// Returns (hit, tEnter, tExit); hit is 1.0 when the ray intersects the box.
// ----------------------------------------------------
fn hitBox(ro: vec3<f32>, rd: vec3<f32>, bmin: vec3<f32>, bmax: vec3<f32>) -> vec3<f32> {
    let inv = 1.0 / rd;

    let tA = (bmin - ro) * inv;
    let tB = (bmax - ro) * inv;

    let tmin = min(tA, tB);
    let tmax = max(tA, tB);

    let t0 = max(max(tmin.x, tmin.y), tmin.z);
    let t1 = min(min(tmax.x, tmax.y), tmax.z);

    return vec3<f32>(select(0.0, 1.0, t1 > max(t0, 0.0)), t0, t1);
}

@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let ro = shaderSystem.cameraPosition;
    let rd = normalize(input.vWorldPos - ro);

    let bmin = shaderUniforms.boxCentre - vec3<f32>(250.0);
    let bmax = shaderUniforms.boxCentre + vec3<f32>(250.0);

    let hit = hitBox(ro, rd, bmin, bmax);
    if (hit.x < 0.5) {
        discard;
    }

    let tEnter = max(hit.y, 0.0);
    let tExit = hit.z;
    let dt = (tExit - tEnter) / f32(STEPS);

    var t = tEnter;
    var colAcc = vec3<f32>(0.0);
    var trans = 1.0;

    let lightDir = normalize(vec3<f32>(0.4, 1.0, 0.3));
    // lighting inside cloud (gives the "volume feel")
    let light = 0.4 + 0.6 * max(dot(lightDir, vec3<f32>(0.0, 1.0, 0.0)), 0.0);
    let cloudCol = mix(vec3<f32>(0.15, 0.18, 0.25), vec3<f32>(1.0, 0.95, 0.85), light);

    // ----------------------------------------------------
    // RAYMARCH (high contrast version)
    // ----------------------------------------------------
    for (var i = 0; i < STEPS; i++) {
        let p = ro + rd * t;
        let d = density(p);

        if (d > 0.01) {
            let stepAlpha = d * 0.18;
            colAcc += trans * cloudCol * stepAlpha;
            trans *= (1.0 - stepAlpha);
        }

        t += dt;
    }

    let alpha = 1.0 - trans;
    var finalCol = colAcc / max(alpha, 0.001);

    // fog (kept light so clouds pop)
    finalCol = applyFog(finalCol, length(input.vWorldPos - ro));

    return vec4<f32>(finalCol, alpha);
}
