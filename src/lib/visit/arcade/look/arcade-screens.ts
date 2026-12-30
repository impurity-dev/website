/**
 * The live cabinets' screens: a flat box laid over each cabinet's face, drawn by the `cabinet`
 * shader (chunky pixels on a curved tube). Each runs its attract loop; played, it runs its
 * demo for a while (`DEMO_SECONDS`). DEEP STACK stays dark. The shader draws every pixel; this
 * says only where the screens are, which game each is, and when it was played.
 */
import { Tally } from '#lib/core/data/tally';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { Batch, type Instanced } from '#lib/engine/instancing/batch';
import { WORLD_FRAME, type Frame } from '#lib/engine/voxels/town';
import { createBox, createShaderMaterial, setShaderFloat, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { CABINETS, ROW_Z } from '#lib/visit/arcade/room/room';

/** How long a cabinet's demo runs once it is played (the shader's `DEMO_LENGTH`). */
export const DEMO_SECONDS = 9;
/** How far into PACKET RUN's demo the eye shows, for a frame (the tell). */
export const EYE_AFTER = 1.4;

/** Where a screen lies over its cabinet's face, in the room's units. */
export const SCREEN = { width: 2.1, height: 2.25, middle: 4.875, before: 0.03, depth: 0.02 };

/** The live cabinets, each with its game: the order the shader knows them in. */
export const SCREENS = CABINETS.filter((c) => !('dead' in c && c.dead)).map((c, game) => ({
    id: c.id,
    game,
    x: c.x
}));

export type CabinetScreenProps = { x: number; frame?: Frame };

/** One cabinet's screen: scaled to the screen, just in front of the cabinet (Babylon layout). */
export class CabinetScreen implements Instanced {
    private dirty = true;

    constructor(private readonly props: CabinetScreenProps) {}

    get changed() {
        return this.dirty;
    }

    writeMatrix = (out: Float32Array, offset: number) => {
        const { x, frame = WORLD_FRAME } = this.props;
        const [ax, ay, az] = frame.x;
        const [bx, by, bz] = frame.z;
        const [w, d] = [SCREEN.width, SCREEN.depth];
        const at = frame.at([x, SCREEN.middle, ROW_Z - SCREEN.before]);
        out.set([ax * w, ay * w, az * w, 0, 0, SCREEN.height, 0, 0, bx * d, by * d, bz * d, 0, ...at, 1], offset);
    };

    settle = () => {
        this.dirty = false;
    };
}

type CabinetScreenBatchProps = { scene: SceneContext; shaders: ShaderLibrary; id: string; game: number; x: number; frame?: Frame };

/** A cabinet's screen with its own picture (its own uniforms, so its own mesh): a batch of one. */
export class CabinetScreenBatch extends Batch<CabinetScreen> {
    readonly id: string;
    readonly material: ShaderMaterial;
    private time = 0;

    constructor(props: CabinetScreenBatchProps) {
        const { scene, shaders, id, game, x, frame } = props;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = `screen-${id}`;
        const material = createShaderMaterial({
            name: `screen-${id}`,
            ...shaders.get('cabinet'),
            attributes: ['position', 'normal'],
            uniforms: [
                'view',
                'viewProjection',
                { name: 'time', type: 'f32' },
                { name: 'screenGame', type: 'f32', defaultValue: game },
                { name: 'screenPlayed', type: 'f32', defaultValue: -1 },
                { name: 'screenEye', type: 'f32', defaultValue: -1 }
            ]
        });
        mesh.material = material;
        super({ scene, mesh, items: [new CabinetScreen({ x, frame })] });
        this.id = id;
        this.material = material;
    }

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}

/** Seconds since a cabinet was played, as the shader takes it (-1: not since you came in). */
export const playedFor = (now: number, at: number | undefined) => (at === undefined ? -1 : Math.max(0, now - at));

/** Seconds into the eye's frame, as the shader takes it (-1: not now, nor coming). */
export const eyeFor = (now: number, at: number | undefined) => (at === undefined || now < at ? -1 : now - at);

export type CabinetScreensProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    frame?: Frame;
};

export class CabinetScreens extends Lifecycle {
    private readonly screens: CabinetScreenBatch[];
    private time = 0;
    private readonly played = new Tally();
    /** When PACKET RUN shows its eye, once (none: not this visit). */
    private eyeAt: number | undefined;

    constructor(props: CabinetScreensProps) {
        super();
        const { scene, shaders, frame } = props;
        this.screens = SCREENS.map(({ id, game, x }) => this.own(new CabinetScreenBatch({ scene, shaders, id, game, x, frame })));
    }

    /** A cabinet played: its demo runs from now. */
    play = (id: string) => {
        if (this.screens.some((s) => s.id === id)) this.played.set(id, this.time);
    };

    /** The demo's tell: one frame of an eye, a moment from now, on PACKET RUN. */
    glimpse = () => {
        this.eyeAt = this.time + EYE_AFTER;
    };

    update = (dt: number) => {
        this.time += dt;
        for (const screen of this.screens) {
            screen.update(dt);
            const { id, material } = screen;
            setShaderFloat(material, 'screenPlayed', playedFor(this.time, this.played.find(id)));
            setShaderFloat(material, 'screenEye', id === 'packet-run' ? eyeFor(this.time, this.eyeAt) : -1);
        }
    };

    setActive = (active: boolean) => {
        for (const screen of this.screens) screen.setActive(active);
        if (active) {
            this.played.clear();
            this.eyeAt = undefined;
        }
    };
}
