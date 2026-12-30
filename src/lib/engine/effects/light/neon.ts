/**
 * Neon signs hung in the world: a panel each, its words drawn once into one picture (the
 * browser's own text, so any script reads) and lit by the `neon` shader as glass tubes with a
 * glow round them. Not blocks: no voxel text.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import { LoadWork } from '#lib/core/machine/loadable';
import {
    createBox,
    createDynamicTexture,
    createShaderMaterial,
    createStorageBuffer,
    setShaderFloat,
    setShaderStorageBuffer,
    setShaderTexture,
    updateDynamicTexture,
    updateStorageBuffer,
    type DynamicTexture2D,
    type EngineContext,
    type SceneContext,
    type ShaderMaterial,
    type StorageBuffer
} from '@babylonjs/lite';
import { Batch, type Instanced } from '#lib/engine/instancing/batch';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

export type NeonSignProps = {
    id: string;
    text: string;
    /** Read top to bottom. */
    vertical: boolean;
    /** The height of one character, in world units. */
    size: number;
};

/** A sign as it is now. One not named is dark and not drawn. */
export type NeonState = {
    id: string;
    at: Vec3Tuple;
    /** The ground directions of its own across and out, at right angles (`out` is behind its face). */
    across: readonly [number, number];
    out: readonly [number, number];
    colour: Rgb;
    /** 0 dark to 1 fully lit. */
    lit: number;
    /** 0 steady, 1 catches now and then, 2 keeps its own time. */
    flicker: 0 | 1 | 2;
};

/** A character's height in the picture, and the clear edge round each sign's cell. */
const EM = 96;
const GUTTER = 32;
export const ATLAS = { width: 2048, height: 3072 } as const;
/** How thick a sign's box is. */
const DEPTH = 0.45;

/** How wide a character is set, in ems. */
const advance = (c: string) => (c === ' ' ? 0.35 : c.charCodeAt(0) < 0x2e80 ? 0.68 : 1.02);

/** A sign's cell in the picture: its words and the space round them, in pixels. */
export const cellOf = ({ text, vertical }: Pick<NeonSignProps, 'text' | 'vertical'>) => {
    const chars = [...text];
    return vertical
        ? { wide: EM * 1.5, high: Math.round(EM * (chars.length * 1.08 + 0.45)) }
        : {
              wide: Math.round(EM * (chars.reduce((sum, c) => sum + advance(c), 0) + 0.7)),
              high: EM * 1.5
          };
};

/** Each cell set down in rows across the picture, tallest first, none over another. */
export const packCells = (cells: readonly { wide: number; high: number }[]) => {
    const places = cells.map(() => ({ x: 0, y: 0 }));
    let x = GUTTER;
    let y = GUTTER;
    let row = 0;
    const order = cells.map((_, i) => i).sort((a, b) => cells[b].high - cells[a].high);
    for (const i of order) {
        const { wide, high } = cells[i];
        if (x + wide + GUTTER > ATLAS.width) {
            x = GUTTER;
            y += row + GUTTER;
            row = 0;
        }
        places[i] = { x, y };
        x += wide + GUTTER;
        row = Math.max(row, high);
    }
    return places;
};

const draw = (signs: readonly NeonSign[], places: readonly { x: number; y: number }[], family: string) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [ATLAS.width, ATLAS.height];
    const ink = canvas.getContext('2d')!;
    ink.fillStyle = '#fff';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.font = `700 ${EM}px '${family}', 'Noto Sans JP', sans-serif`;
    signs.forEach((sign, i) => {
        const { wide, high } = cellOf(sign);
        const { x, y } = places[i];
        if (sign.vertical) [...sign.text].forEach((c, n) => ink.fillText(c, x + wide / 2, y + EM * (0.22 + (n + 0.5) * 1.08)));
        else ink.fillText(sign.text, x + wide / 2, y + high / 2, wide - EM * 0.4);
    });
    return canvas;
};

/** The numbers the shader reads for each sign: three `vec4`s. */
const STRIDE = 12;

/**
 * One neon sign: its words (drawn once into the batch's picture), and how it hangs and burns now
 * (`NeonState`). It knows nothing of the GPU; a `NeonBatch` draws it with the others. One not lit is
 * dark and not drawn.
 */
export class NeonSign implements Instanced {
    private readonly cell: { wide: number; high: number };
    private seat = { index: 0, x: 0, y: 0 };
    private state: NeonState | undefined;
    private dirty = true;

    constructor(private readonly props: NeonSignProps) {
        this.cell = cellOf(props);
    }

    get id() {
        return this.props.id;
    }

    get text() {
        return this.props.text;
    }

    get vertical() {
        return this.props.vertical;
    }

    /** Its cell in the picture, in pixels. */
    get size() {
        return this.cell;
    }

    get changed() {
        return this.dirty;
    }

    /** Where it is in the batch, and where its cell is in the picture. */
    seatAt = (index: number, x: number, y: number) => {
        this.seat = { index, x, y };
        this.dirty = true;
    };

    /** Hang and light it as `state` says. */
    light = (state: NeonState) => {
        this.state = state;
        this.dirty = true;
    };

    /** Put it out. */
    dark = () => {
        if (!this.state) return;
        this.state = undefined;
        this.dirty = true;
    };

    writeMatrix = (out: Float32Array, offset: number) => {
        if (!this.state) return void out.fill(0, offset, offset + 16);
        const { index } = this.seat;
        const { wide, high } = this.cell;
        const unit = this.props.size / EM;
        const [w, h] = [wide * unit, high * unit];
        const { across, out: away, at } = this.state;
        out.set([across[0] * w, 0, across[1] * w, index], offset);
        out.set([0, h, 0, 0], offset + 4);
        out.set([away[0] * DEPTH, 0, away[1] * DEPTH, 0], offset + 8);
        out.set([...at, 1], offset + 12);
    };

    /** Its twelve floats for the shader: its cell in the picture, then its colour, light and flicker. */
    writeState = (out: Float32Array, offset: number) => {
        const { x, y, index } = this.seat;
        const { wide, high } = this.cell;
        out.set([x / ATLAS.width, y / ATLAS.height, (x + wide) / ATLAS.width, (y + high) / ATLAS.height], offset);
        if (!this.state) return;
        const unit = this.props.size / EM;
        out.set([...this.state.colour, this.state.lit, this.state.flicker, index * 0.37, wide * unit, high * unit], offset + 4);
    };

    settle = () => {
        this.dirty = false;
    };
}

export type SignFont = { family: string; url: string };

/** Fetch the face and add it to the page's fonts. */
const addToPage = async ({ family, url }: SignFont) => {
    if (typeof document === 'undefined') return;
    const face = new FontFace(family, `url(${url})`, { weight: '700' });
    document.fonts.add(await face.load());
};

/** The face the street's and the arcade's signs are lettered in. */
export const SIGN_FONT: SignFont = { family: 'Noto Sans JP Signs', url: '/fonts/noto-sans-jp-subset.woff2' };

type FaceWorkProps = { font: SignFont };

/** Bringing a face onto the page: the app loads it (`load.face`, `app/game/loading.ts`) before the signs are lettered. */
export class FaceWork extends LoadWork<void> {
    readonly id: string;
    private readonly font: SignFont;

    constructor(props: FaceWorkProps) {
        super();
        this.font = props.font;
        this.id = `face-${props.font.family.toLowerCase().replaceAll(' ', '-')}`;
    }

    run() {
        return addToPage(this.font);
    }
}

export type NeonBatchProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    signs: readonly NeonSign[];
    /** The face they are lettered in, and where it is fetched from. */
    font: { family: string; url: string };
    /** Under a roof: no fog or banks on it. */
    indoors?: boolean;
};

export class NeonBatch extends Batch<NeonSign> {
    private readonly material: ShaderMaterial;
    private readonly engine: EngineContext;
    private readonly texture: DynamicTexture2D;
    private readonly buffer: StorageBuffer;
    private readonly states: Float32Array;
    private readonly index = new Registry<NeonSign>({ what: 'sign' });
    private time = 0;
    private disposed = false;
    private last = '';

    constructor(props: NeonBatchProps) {
        const { scene, shaders, name, signs, font, indoors = false } = props;
        const engine = scene.surface.engine;
        const places = packCells(signs.map((sign) => sign.size));
        signs.forEach((sign, i) => sign.seatAt(i, places[i].x, places[i].y));
        const states = new Float32Array(signs.length * STRIDE);
        signs.forEach((sign, i) => sign.writeState(states, i * STRIDE));
        const mesh = createBox(engine, { size: 1 });
        mesh.name = name;
        const material = createShaderMaterial({
            name,
            ...shaders.get('neon'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'clear', type: 'f32', defaultValue: indoors ? 1 : 0 }],
            samplers: ['atlas'],
            storageBuffers: [{ name: 'signState', type: 'array<vec4<f32>>' }],
            backFaceCulling: true
        });
        const texture = createDynamicTexture(engine, ATLAS.width, ATLAS.height, { mipMaps: true });
        const buffer = createStorageBuffer(engine, states, `${name}-state`);
        setShaderTexture(material, 'atlas', texture);
        setShaderStorageBuffer(material, 'signState', buffer);
        mesh.material = material;
        super({ scene, mesh, items: signs });
        this.ownSubscriber(() => (this.disposed = true));
        this.engine = engine;
        this.material = material;
        this.texture = texture;
        this.buffer = buffer;
        this.states = states;
        signs.forEach((sign) => this.index.put(sign.id, sign));
        void this.letter(places, font);
    }

    /** Draw the words in the face (the app has loaded it before the world is built; failing that, the system's will do). */
    private letter = (places: readonly { x: number; y: number }[], { family }: { family: string }) => {
        // no page: nothing to draw the words on
        if (typeof document === 'undefined' || this.disposed) return;
        updateDynamicTexture(this.engine, this.texture, draw(this.items, places, family), { invertY: false });
    };

    /** The shader's own numbers, sent after each lay. */
    protected override onLaid() {
        // (the first lay is the base's own, before this has its buffer)
        if (!this.states) return;
        this.items.forEach((sign, i) => sign.writeState(this.states, i * STRIDE));
        updateStorageBuffer(this.engine, this.buffer, this.states);
    }

    /** How far under a roof the signs are, 0.5 to 1 (as the skins' `clear`): fog and banks fade out as it rises. */
    setIndoors = (clear: number) => setShaderFloat(this.material, 'clear', clear);

    /** Light the signs named, where each is now; the rest are put out. */
    show = (states: readonly NeonState[]) => {
        const key = JSON.stringify(states);
        if (key === this.last) return;
        this.last = key;
        const lit = new Map(states.map((state) => [state.id, state]));
        for (const sign of this.items) {
            const state = lit.get(sign.id);
            if (state) sign.light(state);
            else sign.dark();
        }
        this.sync();
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
