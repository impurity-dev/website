#include<shore-varyings>
#include<hash>
#include<voxel>
#include<chaos>
#include<ocean-wave>

const TIDE_REACH: f32 = 13.0;

const TAU: f32 = 6.2831853;

// The cathedral is alive. Every voxel drifts on its own slow orbit, swell-waves crawl
// up the stone like a pulse travelling through flesh, and a scattering of blocks
// piston slowly in and out of the walls — yet the building keeps its silhouette.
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
    let finalWorld = instanceWorld(input);
    let home = finalWorld[3].xyz;
    var centre = home;
    let id = hash2(home.xz * 0.731 + vec2<f32>(home.y * 1.37, home.y * 0.29));

    // Independent wander.
    centre += vec3<f32>(
        sin(time * (0.35 + id * 0.5) + id * 40.0),
        sin(time * (0.3 + id * 0.4) + id * 17.0),
        cos(time * (0.32 + id * 0.6) + id * 29.0)
    ) * 0.09;

    // Swell-waves crawling up the building, in heartbeat rhythm.
    let crawl = sin(home.y * 0.22 - time * 1.4 + sin(home.x * 0.08 + home.z * 0.11) * 2.0);
    let swell = smoothstep(0.55, 1.0, crawl);
    var scale = 1.0 + swell * 0.16 + sin(time * (0.8 + id) + id * TAU) * 0.04;

    // Pistons: ~6% of blocks slide out from the core and back.
    let outward = normalize(vec3<f32>(home.x, 0.0, home.z) + vec3<f32>(1e-4, 0.0, 0.0));
    let piston = step(0.94, hash2(home.zy * 0.37 + vec2<f32>(home.x * 0.11)));
    let stroke = max(0.0, sin(time * (0.25 + id * 0.35) + id * TAU)) * piston;
    centre += outward * stroke * 0.9;

    // the sea shoves at whatever it is washing over
    let tide = reachableSea(home, time);
    let awash = 1.0 - smoothstep(0.0, 1.5, home.y - tide.x);
    centre.y += awash * sin(time * 2.2 + id * TAU) * 0.18;

    // the rock flies apart with the rest of the world
    let undone = undoneOf(centre, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, id);
    centre = undone.pos;
    scale *= undone.scale;
    let worldPos = vec4<f32>(centre + (finalWorld * vec4<f32>(input.position * scale, 0.0)).xyz, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = (finalWorld * vec4<f32>(input.normal, 0.0)).xyz;
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    // Undisplaced voxel centre (stable identity) + how hard this voxel is heaving.
    out.vData = vec4<f32>(home, max(swell, stroke));
    out.vTide = vec2<f32>(tide.x, tide.y);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
