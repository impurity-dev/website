#include<field-varyings>
#include<hash>
#include<voxel>
#include<chaos>

const TAU: f32 = 6.2831853;

fn wrapPositive(v: f32, size: f32) -> f32 {
    return v - size * floor(v / size);
}

fn rotateY(v: vec2<f32>, angle: f32) -> vec2<f32> {
    let c = cos(angle);
    let s = sin(angle);
    return vec2<f32>(v.x * c - v.y * s, v.x * s + v.y * c);
}

// Generic realm voxel. Motion mode and parameters ride in the instance matrix's
// spare fourth row (see packVoxels in voxel-field.ts).
@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let origin = shaderUniforms.origin;
    let m = instanceWorld(input);
    let code = i32(input.world0.w + 0.5);
    // Text and panels carry a rigid flag (+16): no wander, no breathing.
    let rigid = code >= 16;
    let mode = code % 16;
    let p1 = input.world1.w;
    let p2 = input.world2.w;

    var centre = m[3].xyz;
    let id = hash2(centre.xz * 0.731 + vec2<f32>(centre.y * 1.37, centre.y * 0.29));
    var glow = input.instanceColor.a;
    var scale = 1.0;

    if (mode == 1) {
        // Blink: LEDs and synapses.
        let on = step(0.45, fract(time * p1 + id * 7.0));
        glow *= 0.15 + 0.85 * on;
    } else if (mode == 2) {
        // Fall within a column of height p2 centred on the origin.
        let rel = wrapPositive(centre.y - origin.y + p2 * 0.5 - p1 * time, p2);
        centre.y = origin.y - p2 * 0.5 + rel;
        scale *= smoothstep(0.0, 3.0, rel) * (1.0 - smoothstep(p2 - 3.0, p2, rel));
    } else if (mode == 3) {
        // Orbit the realm's vertical axis.
        let rel = rotateY(centre.xz - origin.xz, p1 * time);
        centre = vec3<f32>(origin.x + rel.x, centre.y, origin.z + rel.y);
    } else if (mode == 4) {
        // Ripple outward from the axis.
        let offset = centre.xz - origin.xz;
        let r0 = length(offset);
        let dir = offset / max(r0, 1e-4);
        let r = wrapPositive(r0 + p1 * time, p2);
        centre = vec3<f32>(origin.x + dir.x * r, centre.y, origin.z + dir.y * r);
        let fade = 1.0 - r / p2;
        glow *= fade;
        scale *= smoothstep(0.0, 0.15, fade);
    } else if (mode == 5) {
        centre.y += sin(time * p2 + id * TAU) * p1;
    } else if (mode == 6) {
        // Pulse: swell and contract, burning brightest on the swell.
        let s = sin(time * 2.6 - p2);
        scale *= 1.0 + p1 * s;
        glow *= 0.55 + 0.9 * (0.5 + 0.5 * s);
    }

    // Heat: embers flare and swell in running waves, lettering only brightens.
    let flare = shaderUniforms.heat * (0.75 + 0.25 * sin(time * 6.0 - p2));
    if (rigid) {
        glow *= 1.0 + shaderUniforms.heat * 0.35;
    } else if (glow > 0.0) {
        glow *= 1.0 + flare * 3.5;
        scale *= 1.0 + flare * 0.45;
    }

    glow *= shaderUniforms.power;

    // Organic life: slow waves roll outward from the realm's heart; voxels swell and
    // flare as a crest passes, and every voxel wanders on its own slow path while the
    // structure as a whole keeps its shape.
    let life = select(1.0, 0.0, rigid);
    let breath = shaderUniforms.breath * life;
    let d = distance(centre, origin);
    let wave = 0.5 + 0.5 * sin(d * 0.3 - time * 1.7 + id * 0.6);
    let crest = smoothstep(0.82, 1.0, wave) * life;
    scale *= 1.0 + breath * wave + breath * 0.8 * sin(time * (0.7 + id) + id * TAU);
    centre += vec3<f32>(
        sin(time * (0.5 + id * 0.6) + id * 40.0),
        sin(time * (0.4 + id * 0.5) + id * 17.0),
        cos(time * (0.45 + id * 0.7) + id * 29.0)
    ) * breath * 3.0;
    glow *= 1.0 + crest * 0.8;

    let undone = undoneOf(centre, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, id);
    centre = undone.pos;
    scale *= undone.scale;
    let worldPos = vec4<f32>(centre + (m * vec4<f32>(input.position * scale, 0.0)).xyz, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vWorldPos = worldPos.xyz;
    out.vNormal = normalize((m * vec4<f32>(input.normal, 0.0)).xyz);
    out.vFogDistance = (shaderSystem.view * worldPos).z;
    out.vColor = vec4<f32>(input.instanceColor.rgb, glow);
    out.vData = vec2<f32>(id, crest);
    out.position = shaderSystem.viewProjection * worldPos;
    return out;
}
