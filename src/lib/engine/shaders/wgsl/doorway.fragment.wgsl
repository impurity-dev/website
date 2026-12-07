#include<voxel-varyings>

// A way through: not a surface but a passage seen into. The view's ray is followed past the
// sheet to where it meets the passage's wall, so it has true depth as you move; rings and
// streaks of light run up it toward you, the far end burns, and the frame's edge shimmers.
// Over 1, so the bloom makes it glow.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let half = input.vData.xy;
    let round = input.vData.z > 0.5;
    let p = input.vLocalPos.xy * 2.0 * half;
    let q = p / half;
    if (input.vData.w < 0.5 || (round && dot(q, q) > 1.0)) {
        discard;
    }
    let time = shaderUniforms.time;
    let ray = normalize(input.vWorldPos - scene.vEyePosition.xyz);
    let facing = normalize(input.vNormal);
    let right = vec3<f32>(facing.z, 0.0, -facing.x);
    // how far across and up the ray goes for each unit it goes in
    let drift = vec2<f32>(dot(ray, right), ray.y) / max(abs(dot(ray, facing)), 0.08);

    // how deep it is where it meets the passage's wall
    var deep = 0.0;
    if (round) {
        let e = drift / half;
        let across = max(dot(e, e), 0.000001);
        let b = dot(q, e);
        deep = (-b + sqrt(max(b * b - across * (dot(q, q) - 1.0), 0.0))) / across;
    } else {
        let run = max(abs(drift), vec2<f32>(0.0001));
        let wall = (half - sign(drift) * p) / run;
        deep = min(wall.x, wall.y);
    }
    let size = min(half.x, half.y);
    let z = min(deep / size, 40.0);
    let hit = (p + drift * deep) / half;
    let bearing = atan2(hit.y, hit.x) * 6.3662;
    let strand = floor(bearing);
    let h = fract(sin(strand * 91.7) * 43758.5);

    let near = exp(-z * 0.22);
    let rings = pow(0.5 + 0.5 * sin(z * 4.0 + time * 5.0), 12.0);
    let streak = pow(fract(z * 0.18 + time * (0.5 + h) + h), 8.0) * smoothstep(0.5, 0.1, abs(fract(bearing) - 0.5));
    let far = pow(1.0 - near, 3.0);
    let edge = select(min(half.x - abs(p.x), half.y - abs(p.y)) / size, 1.0 - length(q), round);
    let rim = exp(-edge * 16.0) * (0.75 + 0.25 * sin(time * 3.0 + (p.x + p.y) * 0.9));

    let tint = shaderUniforms.tint;
    let hot = mix(tint, vec3<f32>(1.0), 0.65);
    var colour = tint * (0.04 + near * (1.4 * rings + 1.8 * streak + 0.12));
    colour += hot * (far * (1.7 + 0.2 * sin(time * 2.0)) + rim * 1.3);
    return vec4<f32>(colour * shaderUniforms.power, 1.0);
}
