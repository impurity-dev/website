/**
 * Voxel structures alone: a function that makes cubes (`Block[]`) or voxels (`Voxel[]`) drawn
 * in the skin the game draws them in, with the camera framed on them. If a structure cannot be
 * made by a call with no world round it, it is not a unit yet: that is the thing to refactor.
 */
import type { Rgb } from '#lib/content/locations';
import type { Pose } from '#lib/engine/cameras/director';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { PLACE_SCALE } from '#lib/engine/voxels/lattice/latticed';
import { PlaceSkin } from '#lib/engine/voxels/lattice/place-skin';
import type { Voxel } from '#lib/engine/voxels/block';
import type { Cell } from '#lib/engine/voxels/lattice/lattice';
import { packBlocks, WORLD_FRAME, type Block, type Frame } from '#lib/engine/voxels/town';
import { Turn } from '#lib/engine/effects/turn';
import type { Spot } from '#lib/engine/effects/light/spotlights';
import { controlsFor, defaultsOf, hexOf, rgbOf, type Control, type Values } from './controls';
import { Plinth, type Exhibit, type Pieces } from './plinth';

const classOf = controlsFor('class');

/**
 * A structure is a function of nothing but its own cubes: it has no variables of its own to
 * change. What is drawn on it, the skin, has, and those are what these controls are.
 */
const accent = (): Control =>
    classOf.color('accent', hexOf(ACCENT), 'The colour the skin burns in.', {
        on: 'LatticeSkin constructor { accent }'
    });

const ACCENT: Rgb = [1, 0.04, 0.07];

/** A camera pose looking at the middle of `points` from far enough to see them all. */
const frameOf = (points: Iterable<Vec3Tuple>): Pose => {
    const low: Vec3Tuple = [Infinity, Infinity, Infinity];
    const high: Vec3Tuple = [-Infinity, -Infinity, -Infinity];
    for (const p of points)
        for (let i = 0; i < 3; i++) {
            low[i] = Math.min(low[i], p[i]);
            high[i] = Math.max(high[i], p[i]);
        }
    if (low[0] === Infinity) return { position: [0, 8, -20], target: [0, 2, 0] };
    const middle = low.map((v, i) => (v + high[i]) / 2) as Vec3Tuple;
    const radius = Math.max(4, Math.hypot(...high.map((v, i) => (v - low[i]) / 2)));
    const away = Math.hypot(0.4, 0.45, 1);
    const reach = radius * 2.2;
    return {
        position: [middle[0] + (0.4 / away) * reach, middle[1] + (0.45 / away) * reach, middle[2] - (1 / away) * reach],
        target: middle
    };
};

/** Cubes laid on their own grid, carried into the world by `frame`, drawn as the town draws them. */
export const blocksExhibit = (id: string, title: string, make: () => Block[], frame: Frame = WORLD_FRAME): Exhibit => ({
    id,
    title,
    framed: true,
    size: () => make().length,
    thing: 'LatticeSkin',
    controls: [
        accent(),
        classOf.number('sway', 0, [0, 2], 'How far the skin sways, as in the wind.', {
            on: 'LatticeSkin constructor { sway }'
        })
    ],
    build: ({ scene, shaders, voxels }, v = {}) => {
        const blocks = make();
        const cells = packBlocks(blocks, frame);

        const skin = new LatticeSkin({
            scene,
            shaders,
            voxelManager: voxels,
            cells,
            accent: rgbOf(v.accent ?? hexOf(ACCENT)),
            name: `exhibit-${id}`,
            shader: 'town',
            sway: Number(v.sway ?? 0)
        });
        const pose = frameOf(blocks.map((b) => frame.at(b.at)));

        return new Plinth({ scene, pieces: [skin], floor: false, rig: () => pose });
    }
});

/** Voxels in the world, drawn as a place draws them. */
export const voxelsExhibit = (id: string, title: string, make: () => Voxel[], { edge = [0.25, 0.85, 1], scale }: { edge?: Rgb; scale?: number } = {}): Exhibit => ({
    id,
    title,
    framed: true,
    size: () => make().length,
    thing: 'PlaceSkin',
    controls: [
        classOf.color('edge', hexOf(edge), 'The colour of each voxel’s edge.', {
            on: 'PlaceSkin constructor { edge }'
        }),
        classOf.number('scale', scale ?? PLACE_SCALE, [0.05, 2], 'How big one voxel is drawn.', {
            on: 'PlaceSkin constructor { scale }'
        })
    ],
    build: ({ scene, shaders, voxels }, v = {}) => {
        const blocks = make();

        const skin = new PlaceSkin({
            scene,
            shaders,
            voxels,
            name: `exhibit-${id}`,
            groups: [blocks],
            edge: rgbOf(v.edge ?? hexOf(edge)),
            scale: Number(v.scale ?? scale ?? PLACE_SCALE)
        });
        skin.setGroup(0, 0, true);
        const grown = Number(v.scale ?? scale ?? PLACE_SCALE);
        const pose = frameOf(blocks.map((v) => v.p.map((c) => c * grown) as Vec3Tuple));

        return new Plinth({ scene, pieces: [skin], floor: false, rig: () => pose });
    }
});

/** Lattice cells (spires, tendrils, pods), drawn as the lattice draws them. */
export const cellsExhibit = (id: string, title: string, make: () => Cell[], skin: { shader?: 'lattice' | 'pods'; states?: number } = {}): Exhibit => ({
    id,
    title,
    framed: true,
    size: () => make().length,
    thing: 'LatticeSkin',
    controls: [
        accent(),
        classOf.select('shader', skin.shader ?? 'lattice', ['lattice', 'pods'], 'Which shader draws the cells.', {
            on: 'LatticeSkin constructor { shader }'
        })
    ],
    build: ({ scene, shaders, voxels }, v = {}) => {
        const cells = make();

        const lattice = new LatticeSkin({
            scene,
            shaders,
            voxelManager: voxels,
            cells,
            accent: rgbOf(v.accent ?? hexOf(ACCENT)),
            name: `exhibit-${id}`,
            ...skin,
            shader: (v.shader ?? skin.shader ?? 'lattice') as 'lattice' | 'pods'
        });
        const pose = frameOf(cells.map((c) => c.at));

        return new Plinth({ scene, pieces: [lattice], floor: false, rig: () => pose });
    }
});

const calmTurn = () => {
    const turn = new Turn({ origin: [0, 0, 0] });
    turn.set('calm');
    return turn;
};

/** What an object on show is, for its story: the class, and each variable of it that a story can change. */
export type ObjectShows = { thing: string; controls: readonly Control[] };

/**
 * One object alone, made from its controls: they are its own props and channels and nothing else, so the
 * story has no knob that is not the object's. Drawn in the town's skin, which is left as it is. A change to
 * a control makes the cubes again; `lamps` are the lights that fall on them, read each frame (a `live` control).
 */
export const objectExhibit = (id: string, title: string, shows: ObjectShows, make: (values: Values) => Block[], lamps?: (values: Values, time: number) => Spot[]): Exhibit => ({
    id,
    title,
    framed: true,
    size: () => make(defaultsOf(shows.controls)).length,
    ...shows,
    build: ({ scene, shaders, voxels }, v = defaultsOf(shows.controls)) => {
        const blocks = make(v);
        const skin = new LatticeSkin({
            scene,
            shaders,
            voxelManager: voxels,
            cells: packBlocks(blocks, WORLD_FRAME),
            accent: ACCENT,
            name: `exhibit-${id}`,
            shader: 'town'
        });
        const pose = frameOf(blocks.map((b) => WORLD_FRAME.at(b.at)));
        // the town's lamps give no light in the angry world: the lit ones are shown in the calm
        if (lamps) skin.setTurn(calmTurn());
        let time = 0;
        const lit: Pieces = {
            update: (dt) => {
                time += dt;
                if (lamps) skin.setLamps(lamps(v, time), 0.6);
            }
        };

        return new Plinth({ scene, pieces: [skin, lit], floor: false, rig: () => pose });
    }
});

/** One object that makes lattice cells (spires, tendrils) alone, made from its own controls and nothing else. */
export const objectCellsExhibit = (id: string, title: string, shows: ObjectShows, make: (values: Values) => Cell[]): Exhibit => ({
    id,
    title,
    framed: true,
    size: () => make(defaultsOf(shows.controls)).length,
    ...shows,
    build: ({ scene, shaders, voxels }, v = defaultsOf(shows.controls)) => {
        const cells = make(v);
        const lattice = new LatticeSkin({ scene, shaders, voxelManager: voxels, cells, accent: ACCENT, name: `exhibit-${id}` });
        const pose = frameOf(cells.map((c) => c.at));

        return new Plinth({ scene, pieces: [lattice], floor: false, rig: () => pose });
    }
});
