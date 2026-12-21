import { CellGrid } from '#lib/core/data/cell-grid';
import { rng, seedOf } from '#lib/core/data/rng';
import { COARSE, FINE, putter, STOREY, type Building as Spec, type Ground, type Put, type Style } from '#lib/engine/voxels/facade';
import { Material, type Blocks, type MaterialId } from '#lib/engine/voxels/town';
import { AirConditioner } from '#lib/environment/base/structure/air-conditioner';
import { Drainpipe } from '#lib/environment/base/structure/drainpipe';
import { Balcony } from '#lib/environment/base/structure/balcony';
import { FireEscape } from '#lib/environment/base/structure/fire-escape';
import { Ledge } from '#lib/environment/base/structure/ledge';
import { NeonTrim } from '#lib/environment/base/structure/neon-trim';
import { Parapet } from '#lib/environment/base/structure/parapet';
import { SideWindows } from '#lib/environment/base/structure/side-windows';
import { Wall } from '#lib/environment/base/structure/wall';
import { WallLine } from '#lib/environment/base/structure/wall-line';
import { WindowBays } from '#lib/environment/base/structure/window-bays';
import { Rooftop } from '#lib/environment/compound/rooftop/rooftop';
import { Storefront } from '#lib/environment/compound/storefront/storefront';
import type { Anchored, Placeable } from '#lib/environment/control/contracts';
import { at, type Transform } from '#lib/environment/control/transform';

export type FrontageProps = {
    /** Which side of its street it stands on: +1 or -1. */
    side: 1 | -1;
    /** From and to, along the street. */
    span: readonly [number, number];
    storeys: number;
    /** How deep it is, back from its front. */
    depth: number;
    seed: number;
    /** How its front is dressed (`styleOf` draws one from a seed). */
    style: Style;
};

/**
 * One building: a dressed front, solid sides, back and roof, and its rooftop. Placed with its floor at the
 * position's second axis and its front on the line at its first, `emit` lays it in full and `far` as seen from
 * a distance. Named place: `roof`.
 */
export class Frontage implements Placeable, Anchored {
    private at: Transform = at([0, 0, 0]);

    constructor(private readonly props: FrontageProps) {}

    /** The one a `spec` of a row of buildings describes, standing on `floor` with its front on the line `face`. */
    static of(spec: Spec, ground: Ground): Frontage {
        const { side, s0, s1, storeys, depth, seed, style } = spec;
        const made = new Frontage({ side, span: [s0, s1], storeys, depth, seed, style });
        made.place(at([ground.face, ground.floor, 0]));
        return made;
    }

    get transform() {
        return this.at;
    }

    place = (transform: Transform) => {
        this.at = transform;
    };

    private spec = (): Spec => {
        const { side, span, storeys, depth, seed, style } = this.props;
        return { side, s0: span[0], s1: span[1], storeys, depth, seed, style };
    };

    private ground = () => ({ floor: this.at.position[1], face: this.at.position[0] });

    /** A wall of solid coarse cubes: the building's sides, back and roof. */
    private solid = (put: Put, across: readonly [number, number], up: readonly [number, number], along: readonly [number, number], material: MaterialId = Material.Concrete) =>
        new Wall({ across, up, along, material, size: COARSE }).emit(put);

    /** Sides, back and roof: solid, so nothing is seen through. */
    private shell = (put: Put) => {
        const { side, span, storeys, depth } = this.props;
        const [face, floor] = this.at.position;
        const top = floor + storeys * STOREY;
        const back = side * (face + depth);
        const sides: [number, number] = [side * face, back];
        this.solid(put, sides, [floor, top], [span[0], span[0] + COARSE]);
        this.solid(put, sides, [floor, top], [span[1] - COARSE, span[1]]);
        this.solid(put, [back - side * COARSE, back], [floor, top], span);
        this.solid(put, sides, [top - COARSE, top], span, Material.Roof);
    };

    emit = (blocks: Blocks) => {
        const { side, span, storeys, depth, seed, style } = this.props;
        const [face, floor] = this.at.position;
        const random = rng(seedOf(this.spec()));
        const top = floor + storeys * STOREY;
        const put = putter(blocks, seed, top, floor);
        const cols = Math.floor((span[1] - span[0]) / FINE);
        const wall = new WallLine({ side, face, setback: style.setback });
        const origin = at([0, floor, span[0]]);
        const on = <T extends Placeable>(object: T): T => {
            object.place(origin);
            return object;
        };

        // the front: the shopfront, and the storeys of windows over it
        on(new Storefront({ wall, cols, shop: style.shop, storeys })).emit(put);
        const windows = on(new WindowBays({ wall, cols, storeys, window: style.window, pier: style.pier, bands: style.bands }));
        windows.emit(put, random);
        const { bay, bays, first } = windows;

        if (style.neon) on(new NeonTrim({ wall, storeys, cols, col: random() < 0.5 ? 0 : cols - 1 })).emit(put);
        if (style.setback !== undefined && style.setback < storeys) on(new Ledge({ side, face, storey: style.setback, cols })).emit(put);

        // balconies on every other bay
        if (style.balconies)
            for (let k = 1; k < storeys; k++)
                for (let w = 0; w < bays; w += 2) {
                    const from = first + w * bay - 1;
                    on(new Balcony({ wall, storey: k, from, to: from + style.window + 1 })).emit(put);
                }

        // a fire escape over two bays
        if (style.fireEscape && bays >= 2)
            for (let k = 1; k < storeys; k++) on(new FireEscape({ wall, storey: k, from: first - 1, to: Math.min(cols - 3, first + 2 * bay) })).emit(put);

        // air conditioners under some windows
        for (let k = 1; k < storeys; k++)
            for (let w = 0; w < bays; w++) {
                if (style.balconies && w % 2 === 0) continue;
                if (random() > 0.3) continue;
                on(new AirConditioner({ wall, storey: k, col: first + w * bay + (random() < 0.5 ? 0 : style.window - 2) })).emit(put);
            }

        if (style.pipe) on(new Drainpipe({ wall, storeys, col: random() < 0.5 ? 1 : cols - 2 })).emit(put);

        // the sides' windows first (the first cube in a slot keeps it), then the sides, back and roof
        on(new SideWindows({ side, face, storeys, depth, span })).emit(put, random);
        this.shell(put);

        on(new Parapet({ wall, storeys, cols })).emit(put);
        const roof = new Rooftop({ side, depth, long: span[1] - span[0], tank: style.tank, antenna: style.antenna, dish: style.dish });
        roof.place(at([face, top, span[0]]));
        roof.emit(put, random);
    };

    /** The same bulk as seen only from far off or far below: its windows and bands in coarse cubes, none of the fine dressing. About a quarter of the cubes of `emit`. */
    far = (blocks: Blocks) => {
        const { side, span, storeys, depth, seed, style } = this.props;
        const [face, floor] = this.at.position;
        const random = rng(seedOf(this.spec()));
        const top = floor + storeys * STOREY;
        const put = putter(blocks, seed, top, floor);
        const cols = Math.floor((span[1] - span[0]) / COARSE);
        const lights = new CellGrid<MaterialId>();
        for (let c = 0; c < cols; c++) {
            const s = span[0] + (c + 0.5) * COARSE;
            const window = c > 0 && c < cols - 1 && (c - 1) % 4 < 2;
            for (let y = floor + COARSE / 2; y < top; y += COARSE) {
                const up = (y - floor) % STOREY;
                let material: MaterialId = style.bands && up < COARSE ? Material.Stone : Material.Concrete;
                if (window && up > 2.25 && up < 7.5) {
                    material = lights.ensure(Math.floor((y - floor) / STOREY), Math.floor((c - 1) / 4), () => {
                        const r = random();
                        return r < 0.26 ? Material.Warm : r < 0.36 ? Material.Cool : Material.Glass;
                    });
                }
                put(side * (face + COARSE / 2), y, s, material, COARSE);
            }
        }
        if (style.neon) for (let y = floor + COARSE / 2; y < top; y += COARSE) put(side * (face - COARSE / 2), y, span[0] + COARSE / 2, Material.Neon, COARSE);
        this.shell(put);
        if (style.antenna) {
            const [u, s] = [side * (face + depth * 0.4), (span[0] + span[1]) / 2];
            for (let y = top; y < top + 14; y += COARSE) put(u, y, s, Material.Metal, COARSE);
            put(u, top + 14, s, Material.Neon, COARSE);
        }
    };

    anchor = (name: string): Transform => {
        const { span, storeys } = this.props;
        if (name === 'roof') return at([this.at.position[0], this.at.position[1] + storeys * STOREY, (span[0] + span[1]) / 2]);
        throw new Error(`no anchor '${name}'`);
    };
}
