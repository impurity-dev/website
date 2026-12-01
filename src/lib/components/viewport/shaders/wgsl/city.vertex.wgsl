#include<shore-varyings>
#include<hash>
#include<voxel>
#include<ocean-wave>

const TIDE_REACH: f32 = 13.0;

const TAU: f32 = 6.2831853;

// Phases of one growth's life, as fractions of its period.
const BUILT_BY: f32 = 0.28;
const DECAY_FROM: f32 = 0.7;
const GONE_BY: f32 = 0.9;

// The city is the same living matter as the cathedral, and it is never finished. Each
// growth runs its own slow cycle: blocks swim up into place from the sea, the mass
// lives for a while, then it comes apart from the top and the site lies empty.
// Per-voxel data rides in the matrix's spare row: world0.w = growth seed,
// world1.w = height within the growth (0..1), world2.w = how slow its cycle is.
/** The sea under a block, worked out only for those low enough for it to reach. */
fn reachableSea(home: vec3<f32>, time: f32) -> vec2<f32> {
    if (home.y > TIDE_REACH) {
        return vec2<f32>(-20.0, 0.0);
    }
    return oceanSurface(home.xz, time);
}

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let size = length(m[0].xyz);
    let home = m[3].xyz;
    var centre = home;
    let id = hash2(home.xz * 0.131 + vec2<f32>(home.y * 0.237, home.y * 0.029));

    // ---- lifecycle ----
    let seed = input.world0.w;
    let rise = input.world1.w;
    let period = (45.0 + 75.0 * hash2(vec2<f32>(seed * 91.0, 3.0))) * input.world2.w;
    let clock = time / period + hash2(vec2<f32>(seed * 57.0, 8.0));
    let phase = fract(clock);
    // every rebirth reaches a different height; some stall half-built
    let reach = 0.45 + 0.65 * hash2(vec2<f32>(seed * 33.0, floor(clock)));
    let allowed = 1.0 - smoothstep(reach - 0.04, reach + 0.04, rise + (id - 0.5) * 0.08);

    // assembled bottom-up…
    let building = phase / BUILT_BY * (min(reach, 1.0) + 0.1);
    let arrive = smoothstep(0.0, 1.0, clamp((building - (rise * 0.9 + id * 0.1)) / 0.09, 0.0, 1.0));
    // …and torn down top-first
    let decaying = clamp((phase - DECAY_FROM) / (GONE_BY - DECAY_FROM), 0.0, 1.0);
    let breaking = clamp((decaying - ((1.0 - rise) * 0.75 + id * 0.15)) / 0.1, 0.0, 1.0);

    let scatter = vec3<f32>(
        hash2(home.xy * 0.41) - 0.5,
        hash2(home.yz * 0.37) - 0.5,
        hash2(home.zx * 0.43) - 0.5
    );
    let unbuilt = 1.0 - arrive;
    centre += (scatter * 22.0 - vec3<f32>(0.0, 14.0, 0.0)) * unbuilt * unbuilt;
    centre += vec3<f32>(scatter.x * 14.0, -34.0 * breaking, scatter.z * 14.0) * breaking;
    let present = arrive * (1.0 - breaking * breaking) * allowed;

    // ---- living motion ----
    centre += vec3<f32>(
        sin(time * (0.35 + id * 0.5) + id * 40.0),
        sin(time * (0.3 + id * 0.4) + id * 17.0),
        cos(time * (0.32 + id * 0.6) + id * 29.0)
    ) * size * 0.09;

    let crawl = sin(home.y * 0.11 - time * 1.4 + sin(home.x * 0.04 + home.z * 0.055) * 3.0);
    let swell = smoothstep(0.55, 1.0, crawl);
    let scale = (1.0 + swell * 0.18 + sin(time * (0.8 + id) + id * TAU) * 0.06) * present;

    let heading = hash2(home.zy * 0.19) * TAU;
    let piston = step(0.93, hash2(home.zy * 0.07 + vec2<f32>(home.x * 0.021)));
    let stroke = max(0.0, sin(time * (0.25 + id * 0.35) + id * TAU)) * piston;
    centre += vec3<f32>(cos(heading), 0.0, sin(heading)) * stroke * size * 0.9;

    let worldPos = vec4<f32>(centre + (m * vec4<f32>(input.position * scale, 0.0)).xyz, 1.0);

    // blocks in flight, on their way in or out, run hot
    let forming = arrive * (1.0 - arrive) * 4.0;
    let failing = sin(breaking * 3.14159);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = normalize((m * vec4<f32>(input.normal, 0.0)).xyz);
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    // the tower's roots run under the city too: each beat that passes lights what they feed
    let fed = rootStrength(home.xz) * exp(-max(home.y, 0.0) / 16.0);
    let beat = heartbeat(time * 0.8 - length(home.xz) * 0.022);
    out.vData = vec4<f32>(id, home.y, max(forming, failing), max(max(swell, stroke), fed * (0.2 + beat)));
    let tide = reachableSea(home, time);
    out.vTide = vec2<f32>(tide.x, tide.y);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
