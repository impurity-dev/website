#include<lattice-varyings>
#include<voxel>
#include<chaos>
#include<build>
#include<turn>
#include<alive>

/** `v` turned in the upright plane along `across` by the angle whose cosine and sine are `turn`. */
fn tipped(v: vec3<f32>, across: vec3<f32>, turn: vec2<f32>) -> vec3<f32> {
    let side = dot(v, across);
    let rest = v - across * side - vec3<f32>(0.0, v.y, 0.0);
    return rest + across * (side * turn.x - v.y * turn.y) + vec3<f32>(0.0, side * turn.y + v.y * turn.x, 0.0);
}

/** Where what the city throws is built, under the street's start, out of sight (`HURL_REF` in `visit/street/fall.ts`). */
const HURL_Y = -19.5;

/** `v` turned about the unit `axis` by `angle`. */
fn spun(v: vec3<f32>, axis: vec3<f32>, angle: f32) -> vec3<f32> {
    let c = cos(angle);
    let s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

// The voxel city: cubes of any size, each of a material. Calm, nothing moves; once the world
// has turned, the buildings sway a little from the top and tentacles grow out of them.
// half the width of the arcade's doorway (`ARCADE.door.half`)
const ARCADE_DOOR_HALF = 7.0;

@vertex
fn mainVertex(input: VertexInput) -> VertexOutput {
    let time = shaderUniforms.time;
    let m = instanceWorld(input);
    let along = input.world0.w;
    let seed = input.world1.w;
    let material = input.world2.w;

    var centre = m[3].xyz;
    let anger = streetAnger(centre);
    let tentacle = material > 10.5 && material < 11.5;
    // a building that twists sways far harder than one that only stands in the change
    let twists = fateOf(seed) >= 0.7;
    let reach = along * along * shaderUniforms.sway * anger * select(select(0.25, 1.0, twists) * swayAt(centre), 1.0, tentacle);
    centre.x += sin(time * 0.31 + centre.y * 0.012 + seed * 6.2831) * reach;
    centre.z += cos(time * 0.27 + centre.y * 0.010 + seed * 4.1) * reach;
    // tentacles come out as the world turns, root first, the tip last
    // (and none at all while calm: the curve is not quite nothing at the root)
    let grown = select(1.0, smoothstep(along - 0.08, along, anger * 1.1 - 0.02) * step(0.001, anger), tentacle);

    // people idle: each whole figure sways a little from its feet and breathes, in its own
    // time (its cubes share a seed, and lean by their height in it), never cube by cube
    let person = material > 16.5 && material < 20.5;
    if (person) {
        let pace = 0.45 + 0.35 * fract(seed * 7.13);
        let way = seed * 6.2831;
        let lean = sin(time * pace + way) * 0.16 * along;
        centre.x += cos(way) * lean;
        centre.z += sin(way) * lean;
        centre.y += sin(time * pace * 2.1 + way) * 0.035 * along;
    }

    // the train runs along the rail (the cube's own x axis), and is nowhere between trains
    // the train and everything of it (its doors, seats, straps) runs along the line together
    let train = (material > 14.5 && material < 16.5) || (material > 27.5 && material < 30.5);
    let passing = shaderUniforms.train < 100000.0;
    if (train) {
        centre += normalize(m[0].xyz) * select(0.0, shaderUniforms.train, passing);
    }
    // in the chase's wreck, the front car hangs from the one behind and comes down nose first:
    // it turns about its back end, in the upright plane along the line
    var axes = mat3x3<f32>(m[0].xyz, m[1].xyz, m[2].xyz);
    let wreck = shaderUniforms.wreck;
    let line = shaderUniforms.streetLine;
    let across = vec3<f32>(-line.w, 0.0, line.z);
    if (train && wreck.y > 0.0 && streetAt(centre).y < wreck.z) {
        let turn = vec2<f32>(cos(wreck.y), sin(wreck.y));
        let du = streetAt(centre).y - wreck.z;
        let dy = centre.y - wreck.w;
        centre += across * (du * turn.x - dy * turn.y - du) + vec3<f32>(0.0, du * turn.y + dy * turn.x - dy, 0.0);
        axes = mat3x3<f32>(
            tipped(axes[0], across, turn),
            tipped(axes[1], across, turn),
            tipped(axes[2], across, turn)
        );
    }
    let running = select(1.0, select(0.0, 1.0, passing), train);

    // the arcade's doors slide in from the sides once they have shut behind you; the dome
    // camera's lens looks across the street until it has turned to you, then at you
    let doors = material > 20.5 && material < 21.5;
    let away = material > 21.5 && material < 22.5;
    let toward = material > 22.5 && material < 23.5;
    let marks = shaderUniforms.marks;
    let shown = select(1.0, 1.0 - marks.y, away) * select(1.0, marks.y, toward);
    // the arcade's doors are two leaves that run out of the frame into the walls: a cube past
    // the frame is not drawn at all
    var tucked = 1.0;
    if (doors) {
        let u = streetAt(centre).y;
        let run = (1.0 - marks.x) * ARCADE_DOOR_HALF * sign(u);
        centre += across * run;
        tucked = step(abs(u + run), ARCADE_DOOR_HALF);
    }
    // the train's slide open at the platform; open, nothing of them is left (a cube of no
    // width still shows its sides, as flat squares in the doorway)
    let trainDoor = material > 27.5 && material < 28.5;
    let sliding = select(1.0, 1.0 - shaderUniforms.strike.y, trainDoor);
    tucked *= step(0.01, sliding);

    // the city's attack: a tentacle out of the wall, carried to where it strikes (along the
    // street in the chase, at you in the fall), out root first, a whip, then back in
    let lash = material > 26.5 && material < 27.5;
    var struck = 1.0;
    if (lash) {
        let clock = shaderUniforms.strike.x;
        centre += shaderUniforms.lashAt.xyz;
        let emerged = clamp(clock / 0.35, 0.0, 1.0);
        let back = clamp((clock - 1.4) / 0.5, 0.0, 1.0);
        struck = select(0.0, 1.0, along < emerged && along < 1.0 - back) * step(0.0, clock);
        let whip = sin(clamp(clock / 1.4, 0.0, 1.0) * 3.14159) * along * along;
        centre += normalize(m[0].xyz) * whip * 7.0 * sin(clock * 7.0 - along * 2.5);
    }
    // what the city throws at you in the fall: built out of sight, carried to where it flies,
    // turning end over end, at its size (none: not shown)
    let hurled = material > 30.5 && material < 31.5;
    if (hurled) {
        let line = shaderUniforms.streetLine;
        let rel = centre - vec3<f32>(line.x, HURL_Y, line.y);
        let size = shaderUniforms.strike.z;
        let axis = normalize(vec3<f32>(0.6, 0.3, 0.75));
        centre = shaderUniforms.hurl.xyz + spun(rel, axis, shaderUniforms.hurl.w) * size;
        axes = mat3x3<f32>(
            spun(axes[0], axis, shaderUniforms.hurl.w) * size,
            spun(axes[1], axis, shaderUniforms.hurl.w) * size,
            spun(axes[2], axis, shaderUniforms.hurl.w) * size
        );
        struck = step(0.001, size);
    }
    // the green portal's ring: its cubes fly in from all round and lock together, a few at a
    // time, then the ring turns slowly about its middle; the shards round it turn faster
    let ring = material > 24.5 && material < 25.5;
    if (ring) {
        let rift = shaderUniforms.rift;
        let rel = centre - rift.yzw;
        let h = fract(seed * 7.31 + rel.x * 0.37 + rel.z * 0.53 + rel.y * 0.71);
        let k = clamp((rift.x - h * 0.6) / 0.8, 0.0, 1.0);
        let come = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);
        let far = rel * (2.5 + h * 3.0) + vec3<f32>(0.0, 8.0 + h * 12.0, 0.0);
        let turn = time * select(0.35, 0.9, length(rel.xz) > 10.5) + rift.x * 0.6;
        let around = vec2<f32>(rel.x * cos(turn) - rel.z * sin(turn), rel.x * sin(turn) + rel.z * cos(turn));
        let placed = vec3<f32>(around.x, rel.y + sin(time * 2.0 + h * 6.28) * 0.15, around.y);
        centre = rift.yzw + mix(far, placed, come);
        struck = step(0.0, rift.x) * smoothstep(0.0, 0.25, k);
    }
    let alive = aliveOf(centre, seed, lash || tentacle || train || hurled || ring, time);
    centre.y += alive.lift - alive.drop;

    let undone = undoneOf(centre, shaderUniforms.chaosFocus, shaderUniforms.chaos, shaderUniforms.chaosPush, time, seed);
    centre = undone.pos;
    let built = builtOf(centre);
    // the cube is turned with the grid it was laid on (a street's): its axes are the matrix's
    // the road's slabs meet: no gap between them for the floor under it to show through
    let road = material > 12.5 && material < 14.5;
    let fill = select(vec3<f32>(1.0), vec3<f32>(1.0 / 0.94, 1.0, 1.0 / 0.94), road);
    let p = input.position * fill * vec3<f32>(sliding, 1.0, 1.0) * undone.scale * built.scale * grown * running * shown * tucked * struck * alive.scale;
    let local = axes[0] * p.x + axes[1] * p.y + axes[2] * p.z;
    let normal = normalize(axes[0] * input.normal.x + axes[1] * input.normal.y + axes[2] * input.normal.z);
    let finalPos = vec4<f32>(centre + local, 1.0);

    var out: VertexOutput;
    out.vLocalPos = input.position;
    out.vNormal = normal;
    out.vWorldPos = finalPos.xyz;
    out.vAlong = along;
    out.vKind = material;
    out.vSeed = seed;
    out.vBuilt = built.glow;
    out.fFogDistance = (shaderSystem.view * finalPos).z;
    out.position = shaderSystem.viewProjection * finalPos;
    return out;
}
