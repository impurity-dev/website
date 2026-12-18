/**
 * Everything in a place, as one mesh of lattice cells. Each group of blocks it was made from can
 * be heated or taken away by writing the table its shader reads; the mesh is never rebuilt.
 */
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '#lib/content/locations';
import type { Spot } from '#lib/engine/effects/spotlights';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { LatticeSkin } from './lattice-skin';
import { latticed, placeTable } from './latticed';
import type { VoxelFactory } from './factory';
import type { Voxel } from './block';

export type PlaceSkinProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The voxel mesh maker of this engine. */
    voxels: VoxelFactory;
    name: string;
    groups: readonly (readonly Voxel[])[];
    /** The order the groups claim their lattice slots in. */
    claim?: readonly number[];
    /** Groups that claim slots of their own: ones never shown together with what they overlap. */
    apart?: readonly number[];
    /** World units to one of the blocks'. */
    scale?: number;
    /** The colour the lattice glows with along its cell edges. */
    edge: Rgb;
};

export class PlaceSkin extends Lifecycle {
    protected readonly make: Make;
    private readonly skin: LatticeSkin;
    private readonly table: Float32Array;
    private changed = false;

    constructor(props: PlaceSkinProps) {
        super();
        this.make = props.make ?? construct;
        const { scene, shaders, voxels, name, groups, claim, apart, scale, edge } = props;
        const made = latticed(groups, { claim, apart, scale });
        const { table, cells } = placeTable(made);
        this.table = table;
        this.skin = this.make(LatticeSkin, {
            scene,
            shaders,
            voxelManager: voxels,
            cells,
            accent: edge,
            name,
            shader: 'place',
            states: table.length / 4
        });
        this.own(this.skin);
        this.skin.setStates(table);
    }

    get count() {
        return this.skin.count;
    }

    /** How hot a group burns (0..1), and whether it is there at all. */
    setGroup = (group: number, heat: number, present: boolean) => {
        const at = group * 4;
        const there = present ? 1 : 0;
        const hot = Math.fround(heat);
        if (this.table[at] === hot && this.table[at + 1] === there) return;
        this.table[at] = hot;
        this.table[at + 1] = there;
        this.changed = true;
    };

    setChaos = (amount: number, focus: Vec3Tuple, push = 0) => this.skin.setChaos(amount, focus, push);

    setSpots = (spots: readonly Spot[]) => this.skin.setSpots(spots);

    setActive = (active: boolean) => this.skin.setActive(active);

    update = (dt: number) => {
        if (this.changed) this.skin.setStates(this.table);
        this.changed = false;
        this.skin.update(dt);
    };
}
