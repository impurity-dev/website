#include<voxel-varyings>
#include<hash>
#include<voxel>

const TAU: f32 = 6.2831853;
fn turn(v: vec2<f32>, angle: f32) -> vec2<f32> {
    let c = cos(angle);
    let s = sin(angle);
    return vec2<f32>(v.x * c - v.y * s, v.x * s + v.y * c);
}

// The Watcher's face (`engine/voxels/maw.ts`), a voxel one held in whatever space it is looking
// from: rings of fangs round a throat, an eye in it. Instance translation is in face radii;
// world0.w = part, world1.w = random seed.
// Parts: 0 fang, 1 lip, 2 contour, 3 iris, 4 slit, 5 root, 6 limb (folded in by `unfold`, as `limbPosition`). Its search beam is real light
// (see the beam shader).
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let size = length(m[0].xyz);
    let part = i32(input.world0.w + 0.5);
    let seed = input.world1.w;
    let right = shaderUniforms.eyeRight;
    let up = shaderUniforms.eyeUp;
    let facing = shaderUniforms.eyeNormal;
    let radius = shaderUniforms.eyeSize;
    let lid = shaderUniforms.lid;

    var local = m[3].xyz;
    var visible = 1.0;
    var data = 0.0;
    var worldPos: vec3<f32>;
    var corner = input.position;

    if (part == 0) {
        // the jaws part as the lid opens and close as it shuts: the teeth slide along their length
        local = vec3<f32>(local.xy * (1.0 + 0.16 * (lid - 0.5)), local.z);
        // how far down its tooth this cube is (0 root .. 1 point): `maw.ts` lays it in z
        data = clamp(m[3].z / 0.04, 0.0, 1.0);
    }
    if (part == 3 || part == 4) {
        // the eye wanders inside the throat, and the slit narrows as it stares
        local.x += shaderUniforms.gaze.x;
        local.y += shaderUniforms.gaze.y;
        if (part == 4) {
            local.x = shaderUniforms.gaze.x + (m[3].x * shaderUniforms.pupil);
        }
        data = length(m[3].xy);
    }
    if (part == 5) {
        let reach = length(local.xy);
        local += vec3<f32>(
            sin(time * 1.3 + seed * 40.0 + reach * 4.0),
            cos(time * 1.1 + seed * 23.0 + reach * 4.0),
            sin(time * 0.9 + seed * 11.0)
        ) * 0.07 * (reach - 0.9);
        data = reach;
    }
    if (part == 6) {
        // a limb: pulled in under the rim and back behind the face until it unfolds (0.3 + 0.7 * unfold)
        let k = 0.3 + 0.7 * clamp(shaderUniforms.unfold, 0.0, 1.0);
        local = vec3<f32>(local.xy * k, -0.1 + (local.z + 0.1) * k);
        data = length(m[3].xy);
    }
    // a killed one jerks: every block off its place, a little differently each moment
    let jerk = shaderUniforms.twitch;
    local += (vec3<f32>(
        sin(time * 31.0 + seed * 57.0),
        cos(time * 27.0 + seed * 43.0),
        sin(time * 23.0 + seed * 29.0)
    )) * 0.12 * jerk;
    // it forms out of its surroundings: each block swims in from somewhere nearby
    let arrive = smoothstep(0.0, 1.0, clamp(shaderUniforms.assemble * 1.45 - seed * 0.45, 0.0, 1.0));
    let scatter = vec3<f32>(
        hash2(vec2<f32>(seed, 2.0)) - 0.5,
        hash2(vec2<f32>(seed, 5.0)) - 0.5,
        hash2(vec2<f32>(seed, 9.0)) - 0.5
    );
    local += scatter * 5.0 * (1.0 - arrive) * (1.0 - arrive);
    let breathe = 1.0 + 0.1 * sin(time * (1.5 + seed) + seed * TAU);
    let scale = arrive * visible * shaderUniforms.body * breathe * size;
    let offset = local + corner * scale;
    worldPos = shaderUniforms.eyeCentre + (right * offset.x + up * offset.y + facing * offset.z) * radius;

    let normal = right * input.normal.x + up * input.normal.y + facing * input.normal.z;
    let world4 = vec4<f32>(worldPos, 1.0);

    var out: VertexOutput;
    out.vLocalPos = corner;
    out.vWorldPos = worldPos;
    out.vNormal = normal;
    out.vFogDistance = (shaderSystem.view * world4).z;
    out.vData = vec4<f32>(f32(part), data, seed, length(m[3].xy));
    out.position = shaderSystem.viewProjection * world4;
    return out;
}
