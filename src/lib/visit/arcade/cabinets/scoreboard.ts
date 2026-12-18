/**
 * The scoreboard hung over the kart course: each kart's laps, who leads, what the cluster is doing,
 * and the laps the quorum has agreed on. Its words are drawn into a picture (the browser's own
 * text) whenever the count changes, and laid on a flat box by the `board` shader. `boardLines` is
 * the pure part: the words for a snapshot.
 */
import { Lifecycle } from '#lib/core/lifecycle';
import {
    addToScene,
    createBox,
    createDynamicTexture,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setShaderTexture,
    setThinInstanceCount,
    setThinInstances,
    updateDynamicTexture,
    type DynamicTexture2D,
    type EngineContext,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { Frame } from '#lib/engine/voxels/town';
import { TINTS, roleOf, ROLES } from './karts';
import type { Snapshot } from './track';

/** Where the board hangs (the room's measures: middle) and how big it is. */
export const BOARD = { at: [0, 8.6, 116] as Vec3Tuple, width: 24, height: 7, thick: 0.5 } as const;
/** The picture's size, in pixels. */
export const PICTURE = { width: 1024, height: 300 } as const;

export type BoardRow = { kart: number; name: string; laps: number; tag: string };
export type BoardLines = {
    title: string;
    committed: string;
    state: string;
    rows: BoardRow[];
};

/** The names the karts race under. */
export const NAMES = ['ROSE', 'CYAN', 'AMBER', 'VIOLET', 'MINT'] as const;

/** The words of the board for a cluster as it is: each kart's laps, its place in the cluster, the agreed laps. */
export const boardLines = (snap: Snapshot): BoardLines => ({
    title: 'FOUR NINES · LAP COUNT',
    committed: `AGREED ${String(snap.committed).padStart(3, '0')}`,
    state: snap.state.toUpperCase(),
    rows: snap.karts.map((kart, i) => {
        const role = roleOf(kart, snap);
        return {
            kart: i,
            name: NAMES[i],
            laps: Math.floor(kart.progress),
            tag: role === ROLES.leading ? 'LEADER' : role === ROLES.down ? 'DOWN' : role === ROLES.cutOff ? 'CUT OFF' : ''
        };
    })
});

const rgb = ([r, g, b]: readonly number[]) => `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;

const draw = (lines: BoardLines) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [PICTURE.width, PICTURE.height];
    const ink = canvas.getContext('2d')!;
    ink.textBaseline = 'middle';
    ink.font = '700 34px monospace';
    ink.fillStyle = '#9fe9ff';
    ink.fillText(lines.title, 36, 34);
    ink.textAlign = 'right';
    ink.fillStyle = lines.state === 'STEADY' ? '#9fe9ff' : '#ffb347';
    ink.fillText(lines.state, PICTURE.width - 36, 34);
    // the agreed laps, big, on the right
    ink.font = '700 74px monospace';
    ink.fillStyle = '#fff1d6';
    ink.fillText(lines.committed, PICTURE.width - 36, 150);
    ink.textAlign = 'left';
    ink.font = '700 38px monospace';
    lines.rows.forEach((row, i) => {
        const y = 90 + i * 44;
        ink.fillStyle = rgb(TINTS[row.kart]);
        ink.fillRect(36, y - 15, 30, 30);
        ink.fillStyle = row.tag === 'DOWN' ? '#6b7280' : '#e8f0ff';
        ink.fillText(`${row.name.padEnd(7)} ${String(row.laps).padStart(3, ' ')}`, 82, y);
        ink.fillStyle = row.tag === 'LEADER' ? '#fff1d6' : '#ffb347';
        ink.fillText(row.tag, 330, y);
    });
    return canvas;
};

export type ScoreboardProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    frame: Frame;
};

export class Scoreboard extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly engine: EngineContext;
    private readonly texture: DynamicTexture2D;
    private time = 0;
    private last = '';

    constructor(props: ScoreboardProps) {
        super();
        const { scene, shaders, frame } = props;
        this.engine = scene.surface.engine;
        this.mesh = createBox(this.engine, { size: 1 });
        this.mesh.name = 'arcade-scoreboard';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'arcade-scoreboard',
            ...shaders.get('board'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }],
            samplers: ['board'],
            backFaceCulling: true
        });
        this.texture = createDynamicTexture(this.engine, PICTURE.width, PICTURE.height, {
            mipMaps: true
        });
        setShaderTexture(this.material, 'board', this.texture);
        this.mesh.material = this.material;
        setThinInstances(this.mesh, boardMatrix(frame), 1);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** Write what the cluster has: the picture is drawn again only when its words are different. */
    show = (snap: Snapshot) => {
        if (typeof document === 'undefined') return;
        const lines = boardLines(snap);
        const key = JSON.stringify(lines);
        if (key === this.last) return;
        this.last = key;
        updateDynamicTexture(this.engine, this.texture, draw(lines), { invertY: false });
    };

    setActive = (active: boolean) => setThinInstanceCount(this.mesh, active ? 1 : 0);

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}

/** The board's matrix (Babylon layout): across to the viewer's right, out away from them, down the hall. */
export const boardMatrix = (frame: Frame): Float32Array => {
    const { at, width, height, thick } = BOARD;
    const ground = (v: [number, number]): [number, number] => [v[0] * frame.x[0] + v[1] * frame.z[0], v[0] * frame.x[2] + v[1] * frame.z[2]];
    const [across, out] = [ground([1, 0]), ground([0, 1])];
    return new Float32Array([across[0] * width, 0, across[1] * width, 0, 0, height, 0, 0, out[0] * thick, 0, out[1] * thick, 0, ...frame.at(at), 1]);
};
