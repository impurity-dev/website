#include<voxel-varyings>
#include<hash>
#include<voxel>

const TAU: f32 = 6.2831853;
const SOCKET: f32 = 0.74;

/** Half-height of the opening between the lids at `x`, for an eye opened `lid` (0..1). */
fn lidChord(x: f32, lid: f32) -> f32 {
    return lid * sqrt(max(SOCKET * SOCKET - x * x, 0.0)) * 1.04;
}

fn turn(v: vec2<f32>, angle: f32) -> vec2<f32> {
    let c = cos(angle);
    let s = sin(angle);
    return vec2<f32>(v.x * c - v.y * s, v.x * s + v.y * c);
}

// The Watcher: a voxel eye held in whatever space it is looking from. Instance
// translation is in eye radii; world0.w = part, world1.w = random seed.
// Parts: 0 ring, 1 socket, 2 iris, 3 pupil, 4 lid, 5 tendril. Its search beam is real light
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
        // two rings turning against each other
        let outer = step(0.88, length(local.xy));
        local = vec3<f32>(turn(local.xy, time * mix(-0.35, 0.2, outer)), local.z);
    }
    if (part == 2 || part == 3) {
        local.x += shaderUniforms.gaze.x;
        local.y += shaderUniforms.gaze.y;
        if (part == 3) {
            local.x = shaderUniforms.gaze.x + (m[3].x * shaderUniforms.pupil);
        }
        visible = step(abs(local.y), lidChord(local.x, lid));
        data = length(m[3].xy);
    }
    if (part == 4) {
        let opening = lidChord(local.x, lid);
        visible = step(opening, abs(local.y)) * step(lid, 0.985);
        data = abs(local.y) - opening;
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
    out.vData = vec4<f32>(f32(part), data, seed, atan2(m[3].y, m[3].x));
    out.position = shaderSystem.viewProjection * world4;
    return out;
}
