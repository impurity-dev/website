#include<traffic-varyings>
#include<palette>

// A packet in flight: a small sphere drawn out along its cable's curve (see traffic.ts).
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let start = input.world0.xyz;
    let control = input.world1.xyz;
    let finish = input.world2.xyz;

    // which districts this route needs, which one it is the way round, whose spoke it is
    let code = u32(input.world2.w + 0.5);
    let down = u32(shaderUniforms.down + 0.5);
    let needs = code & 31u;
    let around = (code >> 6u) & 7u;
    let owner = (code >> 10u) & 7u;
    var open = (needs & down) == 0u;
    if (around > 0u) {
        open = open && (down & (1u << (around - 1u))) != 0u;
    }
    var busy = 0.0;
    if (owner > 0u && owner < 5u) {
        busy = shaderUniforms.busy[owner - 1u];
    }
    if (owner == 5u) {
        busy = shaderUniforms.busyLast;
    }

    let t = fract(input.world0.w + shaderUniforms.time * input.world1.w);
    let u = 1.0 - t;
    let here = start * u * u + control * 2.0 * u * t + finish * t * t;
    let heading = normalize((control - start) * u + (finish - control) * t);

    let size = shaderUniforms.size * (1.0 + busy * 0.8) * select(0.0, 1.0, open);
    let local = input.position * size;
    // stretched into a streak along the way it is going
    let stretched = local + heading * dot(local, heading) * 7.0;
    let worldPos = vec4<f32>(here + stretched, 1.0);

    // the tower's heartbeat runs out through its own wiring
    let beat = heartbeat(shaderUniforms.time * 0.8 - length(here.xz) * 0.022);
    // traffic sent the long way round runs amber
    var colour = input.instanceColor.rgb;
    if (around > 0u) {
        colour = vec3<f32>(1.0, 0.66, 0.14);
    }
    // under its eye, everything flushes red
    colour = mix(colour, CRIMSON, shaderUniforms.alarm * 0.75);

    var out: VertexOutput;
    let ends = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.92, 1.0, t));
    out.vColor = vec4<f32>(colour * (1.0 + busy * 2.5 + beat * 1.1), ends * (0.72 + busy * 0.28));
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
