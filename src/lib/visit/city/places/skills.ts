import type { Make } from '#lib/core/make';
/**
 * THE HELIX: what the code is made of. A double helix climbing out of a pool of code, and
 * round it a pod for each family of skills, holding one bead for every skill in it.
 */
import { made } from './material';
import type { SceneContext } from '@babylonjs/lite';
import { childPath, lookup, type FsDir, sectionPath } from '#lib/content/fs';
import { RESUME, type SkillGroup } from '#lib/content/resume';
import type { Rgb } from '#lib/content/locations';
import type { VoxelFactory } from '#lib/engine/voxels/factory';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { box, ring, strut } from './blocks';
import { glyphPixels } from '#lib/engine/voxels/font';
import { PlaceRealm, type PlaceLayout, type Prop, type PlaceRealmProps } from './place-realm';
import type { RealmTheme } from '#lib/engine/scene/realm';
import { arcSlots } from './slots';
import { add3, mixRgb, Motion, radial, scale3, type Random } from '#lib/engine/voxels/shapes';
import type { Voxel } from '#lib/engine/voxels/block';

export const SKILLS_THEME: RealmTheme = {
    accent: [0.22, 1, 0.35],
    fogColor: [0.004, 0.026, 0.01],
    fogDensity: 0.0095,
    clearColor: [0.002, 0.016, 0.006]
};

const ROOT = sectionPath('skills');
const STRAND: Rgb = [0.02, 0.09, 0.04];
const RUNG: Rgb = [0.1, 0.5, 0.2];
const DECK: Rgb = [0.022, 0.05, 0.03];
const GREEN: Rgb = [0.22, 1, 0.35];

const HELIX = { x: 46, radius: 9, twist: 0.26, speed: 0.3, bottom: -16, top: 70 } as const;

/** A pod: a glass cell with one bead per skill climbing inside it. */
export const podVoxels = ([x, y, z]: Vec3Tuple, beads: number): Voxel[] => [
    ...box([x, y - 1.4, z], [6, 2, 6], 0.85, { c: DECK }),
    ...ring([x, y + 0.4, z], 3.1, 'xz', 0.35, { c: GREEN, e: 0.45 }),
    // the cell's four uprights and its cap
    ...[-2.2, 2.2].flatMap((dx) => [-2.2, 2.2].flatMap((dz) => strut([x + dx, y + 0.4, z + dz], [x + dx, y + 9, z + dz], 0.26, { c: STRAND }))),
    ...ring([x, y + 9.2, z], 2.6, 'xz', 0.3, { c: GREEN, e: 0.3 }),
    ...Array.from({ length: Math.min(20, beads) }, (_, i): Voxel => {
        const angle = i * 1.15;
        return {
            p: [x + Math.cos(angle) * 1.35, y + 1 + i * 0.39, z + Math.sin(angle) * 1.35],
            s: 0.72,
            c: i % 3 === 0 ? [0.75, 1, 0.8] : GREEN,
            e: 1,
            m: Motion.Pulse,
            p1: 0.18,
            p2: i * 0.55
        };
    })
];

export const helixScenery = (pods: readonly Prop[], random: Random): Voxel[] => {
    const voxels: Voxel[] = [];
    const spin = { m: Motion.Orbit, p1: HELIX.speed };
    // the strands turn about the realm's axis, which the field's origin puts at the helix
    for (let y: number = HELIX.bottom; y <= HELIX.top; y += 0.6) {
        const a = y * HELIX.twist;
        const out: Vec3Tuple = [Math.cos(a) * HELIX.radius, 0, Math.sin(a) * HELIX.radius];
        for (const s of [1, -1]) {
            const lit = random() < 0.2;
            voxels.push({
                p: [HELIX.x + out[0] * s, y, out[2] * s],
                s: 1.15,
                c: lit ? GREEN : STRAND,
                e: lit ? 1.4 : 0,
                ...spin
            });
        }
        if (Math.abs(((y - HELIX.bottom) / 3) % 1) < 0.1) {
            for (let k = -0.75; k <= 0.75; k += 0.15) {
                voxels.push({
                    p: [HELIX.x + out[0] * k, y, out[2] * k],
                    s: 0.5,
                    c: RUNG,
                    e: 0.8,
                    ...spin
                });
            }
        }
    }
    // the pool it climbs from: rings of deck over dark water
    for (let x = -40; x <= 66; x++) {
        for (let z = -52; z <= 52; z++) {
            const r = Math.hypot(x - HELIX.x, z);
            if (r < 13) continue;
            const walk = r % 14 < 4;
            voxels.push(
                walk
                    ? { p: [x, -2.4, z], s: 0.97, c: DECK }
                    : {
                          p: [x, -3.2, z],
                          s: 0.95,
                          c: [0.01, 0.06, 0.025],
                          e: 0.12,
                          m: Motion.Pulse,
                          p1: 0.12,
                          p2: r * 0.5
                      }
            );
        }
    }
    // every pod is fed by a strand from the helix
    for (const pod of pods) {
        voxels.push(...strut([HELIX.x - HELIX.radius, pod.at[1] - 3, 0], [pod.at[0] + 2, pod.at[1] - 4.6, pod.at[2]], 0.34, { c: RUNG, e: 0.4 }, true));
    }
    // code rain, far behind
    const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/*#';
    for (let c = 0; c < 44; c++) {
        const dir = radial(-1.5 + random() * 3);
        const base = add3([HELIX.x - 6, 0, 0], scale3(dir, 34 + random() * 26));
        const speed = 6 + random() * 8;
        const length = 12 + Math.floor(random() * 14);
        const startY = random() * 90 - 20;
        for (let k = 0; k < length; k++) {
            const glyph = glyphPixels(glyphs[Math.floor(random() * glyphs.length)]);
            const head = k === 0;
            for (const [gx, gy] of glyph) {
                voxels.push({
                    p: add3(base, [(gx - 2) * 0.2 * dir[2], startY + k * 1.6 + (6 - gy) * 0.2, -(gx - 2) * 0.2 * dir[0]]),
                    s: 0.18,
                    c: head ? [0.8, 1, 0.85] : mixRgb(GREEN, [0.05, 0.4, 0.1], k / length),
                    e: head ? 2.6 : 1.4 * (1 - k / length) + 0.2,
                    m: Motion.Fall,
                    p1: speed,
                    p2: 120
                });
            }
        }
    }
    return voxels;
};

export const helixLayout = (random: Random = Math.random, groups: readonly SkillGroup[] = RESUME.skills): PlaceLayout => {
    const files = (lookup(ROOT) as FsDir).children;
    const slots = arcSlots(files.length, 68);
    const props: Prop[] = files.map((file, i) => {
        const { x, z, base } = slots[i];
        return {
            path: childPath(ROOT, file.name),
            at: [x, base + 5, z],
            top: base + 11,
            voxels: made('real', podVoxels([x, base, z], groups[i]?.items.length ?? 6))
        };
    });
    return {
        root: ROOT,
        scenery: made('grown', helixScenery(props, random)),
        props,
        overview: { position: [-54, 21, 0], target: [16, 8, 0] }
    };
};

export const createSkillsRealm = (
    scene: SceneContext,
    shaders: ShaderLibrary,
    voxels: VoxelFactory,
    random: Random = Math.random,
    onFight?: PlaceRealmProps['onFight'],
    make?: Make
) => {
    const layout = helixLayout(random);
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    return new PlaceRealm({
        make,
        ...layout,
        onFight,
        scene,
        shaders,
        voxels,
        theme: SKILLS_THEME,
        edge: [0.035, 0.17, 0.06],
        // the helix turns about this
        lamps: layout.props.map((p) => ({
            path: p.path,
            apex: [p.at[0] + 4, 36, p.at[2] * 0.75],
            tip: [p.at[0], -1, p.at[2]],
            radius: 4
        })),
        lampTint: [0.4, 1, 0.55],
        patrol: { centre: [28, 0, 0], radius: 24, height: 30, floor: -2 }
    });
};
