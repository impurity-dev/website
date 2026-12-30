/**
 * Neon signs hung in the world: a panel each, its words drawn once into one picture (the
 * browser's own text, so any script reads) and lit by the `neon` shader as glass tubes with a
 * glow round them. Not blocks: no voxel text.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { LoadableMachine, LoadWork } from '#lib/core/machine/loadable';
import {
    addToScene,
    createBox,
    createDynamicTexture,
    createShaderMaterial,
    createStorageBuffer,
    removeFromScene,
    setShaderFloat,
    setShaderStorageBuffer,
    setShaderTexture,
    setThinInstanceCount,
    setThinInstances,
    updateDynamicTexture,
    updateStorageBuffer,
    type DynamicTexture2D,
    type EngineContext,
    type Mesh,
    type SceneContext,
    type ShaderMaterial,
    type StorageBuffer
} from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/math/math';

export type NeonSign = {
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
export const cellOf = ({ text, vertical }: NeonSign) => {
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

export type NeonSignsProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    name: string;
    signs: readonly NeonSign[];
    /** The face they are lettered in, and where it is fetched from. */
    font: { family: string; url: string };
    /** Under a roof: no fog or banks on it. */
    indoors?: boolean;
    /** The face coming in; the page's own by default (a test hands in a loaded or a failing one). */
    face?: LoadableMachine<void>;
};

type SignFont = { family: string; url: string };

/** Fetch the face and add it to the page's fonts. */
const addToPage = async ({ family, url }: SignFont) => {
    if (typeof document === 'undefined') return;
    const face = new FontFace(family, `url(${url})`, { weight: '700' });
    document.fonts.add(await face.load());
};

/** The face the street's and the arcade's signs are lettered in. */
export const SIGN_FONT: SignFont = { family: 'Noto Sans JP Signs', url: '/fonts/noto-sans-jp-subset.woff2' };

type FaceWorkProps = { font: SignFont };

/** Bringing a face onto the page. */
class FaceWork extends LoadWork<void> {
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

const FACES = new Map<string, LoadableMachine<void>>();

/** A face as a `LoadableMachine`, once per family: a loading state warms it, the signs await it. */
export const signFace = (font: SignFont): LoadableMachine<void> => {
    let face = FACES.get(font.family);
    if (!face) {
        face = new LoadableMachine({ work: new FaceWork({ font }) });
        FACES.set(font.family, face);
    }
    return face;
};

export class NeonSigns extends Lifecycle {
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    private readonly engine: EngineContext;
    private readonly texture: DynamicTexture2D;
    private readonly buffer: StorageBuffer;
    private readonly cells: { wide: number; high: number }[];
    private readonly matrices: Float32Array;
    private readonly states: Float32Array;
    private readonly index: Registry<number>;
    private shown = true;
    private time = 0;
    private disposed = false;
    private readonly face: LoadableMachine<void>;
    /** A face was handed in, so there is something to draw on even where there is no page. */
    private readonly facedAlready: boolean;
    private last = '';

    constructor(props: NeonSignsProps) {
        super();
        this.ownSubscriber(() => (this.disposed = true));
        const { scene, shaders, name, signs, font, indoors = false, face } = props;
        this.face = face ?? signFace(font);
        this.facedAlready = face !== undefined;
        this.engine = scene.surface.engine;
        this.cells = signs.map(cellOf);
        this.index = new Registry({ what: 'sign' });
        signs.forEach((s, i) => this.index.put(s.id, i));
        this.signs = signs;
        const places = packCells(this.cells);
        this.matrices = new Float32Array(signs.length * 16);
        this.states = new Float32Array(signs.length * STRIDE);
        places.forEach(({ x, y }, i) => {
            const { wide, high } = this.cells[i];
            this.states.set([x / ATLAS.width, y / ATLAS.height, (x + wide) / ATLAS.width, (y + high) / ATLAS.height], i * STRIDE);
        });
        this.mesh = createBox(this.engine, { size: 1 });
        this.mesh.name = name;
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name,
            ...shaders.get('neon'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }, { name: 'clear', type: 'f32', defaultValue: indoors ? 1 : 0 }],
            samplers: ['atlas'],
            storageBuffers: [{ name: 'signState', type: 'array<vec4<f32>>' }],
            backFaceCulling: true
        });
        this.texture = createDynamicTexture(this.engine, ATLAS.width, ATLAS.height, {
            mipMaps: true
        });
        this.buffer = createStorageBuffer(this.engine, this.states, `${name}-state`);
        setShaderTexture(this.material, 'atlas', this.texture);
        setShaderStorageBuffer(this.material, 'signState', this.buffer);
        this.mesh.material = this.material;
        setThinInstances(this.mesh, this.matrices, signs.length);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
        void this.letter(places, font);
    }

    private readonly signs: readonly NeonSign[];

    /** How far under a roof the signs are, 0.5 to 1 (as the skins' `clear`): fog and banks fade out as it rises. */
    setIndoors = (clear: number) => setShaderFloat(this.material, 'clear', clear);

    /** Draw the words, once the face to draw them in has come. */
    private letter = async (places: readonly { x: number; y: number }[], { family }: { family: string }) => {
        // no page and no loader handed in: nothing to draw the words on
        if (typeof document === 'undefined' && !this.facedAlready) return;
        try {
            await this.face.load();
        } catch {
            // no face of our own: the system's will do
        }
        if (this.disposed) return;
        updateDynamicTexture(this.engine, this.texture, draw(this.signs, places, family), {
            invertY: false
        });
    };

    /** Light the signs named, where each is now; the rest are put out. */
    show = (states: readonly NeonState[]) => {
        const key = JSON.stringify(states);
        if (key === this.last) return;
        this.last = key;
        this.matrices.fill(0);
        for (const state of states) {
            const i = this.index.find(state.id);
            if (i === undefined) continue;
            const { wide, high } = this.cells[i];
            const unit = this.signs[i].size / EM;
            const [w, h] = [wide * unit, high * unit];
            const o = i * 16;
            this.matrices.set([state.across[0] * w, 0, state.across[1] * w, i], o);
            this.matrices.set([0, h, 0, 0], o + 4);
            this.matrices.set([state.out[0] * DEPTH, 0, state.out[1] * DEPTH, 0], o + 8);
            this.matrices.set([...state.at, 1], o + 12);
            this.states.set([...state.colour, state.lit, state.flicker, i * 0.37, w, h], i * STRIDE + 4);
        }
        updateStorageBuffer(this.engine, this.buffer, this.states);
        if (this.shown) setThinInstances(this.mesh, this.matrices, this.signs.length);
    };

    setActive = (active: boolean) => {
        if (active === this.shown) return;
        this.shown = active;
        if (active) setThinInstances(this.mesh, this.matrices, this.signs.length);
        setThinInstanceCount(this.mesh, active ? this.signs.length : 0);
    };

    update = (dt: number) => {
        this.time += dt;
        setShaderFloat(this.material, 'time', this.time);
    };
}
