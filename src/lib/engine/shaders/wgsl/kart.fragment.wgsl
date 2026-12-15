#include<voxel-varyings>
#include<palette>
#include<fog>

// A kart on the arcade's loop (`visit/arcade/karts.ts`), part by part (`vData.x`): 0 the body in
// its own colour, 1 the nose with a pale stripe, 2 a wheel (black, a lit hub), 3 the wing, 4 the
// seat, 5 a headlamp, 6 the steering wheel. `role` says what it is to the cluster: 0 down,
// 1 following, 2 leading (a halo of our light on the wing), 3 cut off from the rest (it flickers).
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let role = shaderUniforms.role;
    let part = input.vData.x;
    let p = input.vLocalPos;
    let n = normalize(input.vNormal);
    let tint = shaderUniforms.tint;
    let top = max(n.y, 0.0);
    let sun = 0.4 + 0.35 * top + 0.15 * max(n.z, 0.0);

    var col = tint * sun;
    if (part > 0.5 && part < 1.5) {
        col = mix(tint * sun * 1.15, vec3<f32>(0.95), step(abs(p.x), 0.12) * step(0.0, n.y));
    } else if (part > 1.5 && part < 2.5) {
        // a tyre with a bright hub on its outer face
        let hub = step(length(p.yz), 0.28) * step(0.5, abs(n.x));
        col = vec3<f32>(0.03) + tint * hub * 1.6;
    } else if (part > 2.5 && part < 3.5) {
        let edge = step(0.4, max(abs(p.x), abs(p.z)));
        col = mix(tint * 0.5 * sun, tint * 2.0, edge * step(0.5, n.y));
    } else if (part > 3.5 && part < 4.5) {
        col = vec3<f32>(0.05, 0.05, 0.07) + tint * 0.15 * top;
    } else if (part > 4.5 && part < 5.5) {
        col = vec3<f32>(1.0, 0.95, 0.85) * 2.4;
    } else if (part > 5.5) {
        col = vec3<f32>(0.1) + tint * 0.4 * top;
    }

    if (role > 1.5 && role < 2.5 && part > 2.5 && part < 3.5) {
        col = OUR_LIGHT * 2.4 * (0.75 + 0.25 * sin(time * 4.0));
    }
    if (role > 2.5) {
        col *= 0.55 + 0.45 * step(0.5, fract(time * 7.0 + p.x * 3.0));
    }
    if (role < 0.5) {
        col = vec3<f32>(0.04, 0.045, 0.05) + STEEL * 0.08 * top;
    }
    col = applyFog(col, input.vFogDistance * 0.05);
    return vec4<f32>(col, 1.0);
}
