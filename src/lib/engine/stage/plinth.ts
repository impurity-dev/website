/**
 * A plain dark floor with a grid, so one thing can be looked at out of its realm. An exhibit
 * is a part on a plinth: the plinth draws the floor, the exhibit's `pieces` draw the thing.
 */
import { Lifecycle } from '#lib/core/lifecycle';
import { addToScene, createGridMaterial, createGround, removeFromScene, type SceneContext } from '@babylonjs/lite';
import type { Pose } from '#lib/engine/cameras/director';
import { argTypesOf, defaultsOf, type Control, type Values } from './controls';
import type { StageBuild, StagePart, StageWorld } from './stage';

/** One thing shown on its own: what a story passes to `StageView`. */
export type Exhibit = {
    /** Stable, unique: it names the story and the coverage test. */
    id: string;
    title: string;
    build: StageBuild;
    /** The part frames itself (its `rig`), so the story rests the camera there. */
    framed?: boolean;
    /** For a structure: how many cubes or voxels the function makes (a test: it makes some, alone). */
    size?: () => number;
    /** Where the camera rests; the plinth's default looks at the middle from the front. */
    pose?: Pose;
    /** The class or function on show: its controls are its variables. */
    thing?: string;
    /** What a story can change about it: the thing's own, and the showcase's, kept apart. */
    controls?: readonly Control[];
};

export const PLINTH_POSE: Pose = { position: [0, 5, -12], target: [0, 2, 0] };
const FLOOR_SIZE = 80;

/** What an exhibit draws and moves: the plinth adds the floor and passes time on. */
export type Pieces = {
    update?: (dt: number) => void;
    dispose?: () => void;
    setActive?: (active: boolean) => void;
};

export type PlinthProps = {
    scene: SceneContext;
    pieces: readonly Pieces[];
    /** Lay the grid floor (default), or leave the ground to the pieces. */
    floor?: boolean;
    rig?: (time: number) => Pose;
};

/** A stage part made of the floor and these pieces. */
export class Plinth extends Lifecycle implements StagePart {
    /** Where the camera rests of its own accord, when the part knows (a structure frames itself). */
    readonly rig: ((time: number) => Pose) | undefined;

    private readonly pieces: readonly Pieces[];

    constructor(props: PlinthProps) {
        super();
        const { scene, pieces, floor = true, rig } = props;
        this.pieces = pieces;
        this.rig = rig;
        this.ownSubscriber(() => pieces.forEach((piece) => piece.dispose?.()));
        if (!floor) return;
        const ground = createGround(scene.surface.engine, {
            width: FLOOR_SIZE,
            height: FLOOR_SIZE
        });
        ground.name = 'plinth';
        ground.pickable = false;
        ground.material = createGridMaterial({
            name: 'plinth',
            mainColor: [0.01, 0.012, 0.02],
            lineColor: [0.08, 0.2, 0.25],
            gridRatio: 1,
            majorUnitFrequency: 5
        });
        addToScene(scene, ground);
        this.ownSubscriber(() => removeFromScene(scene, ground));
    }

    setActive = (active: boolean) => this.pieces.forEach((piece) => piece.setActive?.(active));
    update = (dt: number) => this.pieces.forEach((piece) => piece.update?.(dt));
}

/** An exhibit whose build is `pieces` on a plinth. */
export const onPlinth = (
    id: string,
    title: string,
    make: (world: StageWorld, values: Values) => Pieces | Pieces[],
    pose: Pose = PLINTH_POSE,
    shows?: { thing: string; controls: readonly Control[] }
): Exhibit => ({
    id,
    title,
    pose,
    ...shows,
    build: (world, values = defaultsOf(shows?.controls)) => {
        const made = make(world, values);
        // eslint-disable-next-line no-restricted-syntax -- a factory: it makes the parts others ask for
        return new Plinth({ scene: world.scene, pieces: Array.isArray(made) ? made : [made] });
    }
});

/** A story's args for the exhibit `id` of `list`: Storybook reads its stories without running them, so each is named by hand. */
export const showing = (list: readonly Exhibit[], id: string) => {
    const exhibit = list.find((e) => e.id === id);
    if (!exhibit) throw new Error(`no exhibit "${id}"`);
    return {
        build: exhibit.build,
        pose: exhibit.pose,
        gameRig: exhibit.framed === true,
        controls: exhibit.controls,
        ...defaultsOf(exhibit.controls)
    };
};

/** A story's `argTypes` for the exhibit `id` of `list`: one control for each thing it can change. */
export const controlsOf = (list: readonly Exhibit[], id: string) => {
    const exhibit = list.find((e) => e.id === id);
    if (!exhibit) throw new Error(`no exhibit "${id}"`);
    return argTypesOf(exhibit.thing, exhibit.controls);
};
