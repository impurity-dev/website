import { token } from '#lib/core/lifecycle/scope';
import { createBox, type EngineContext, type Mesh } from '@babylonjs/lite';

/** One per engine: the scene scope provides it (`app/game/services.ts`). */
export const VOXELS = token<VoxelFactory>('voxels');

export type VoxelFactoryProps = { engine: EngineContext };

/**
 * Factory for unit-cube voxel meshes. Lite meshes are plain data that callers add to
 * (and remove from) the scene themselves, so each consumer owns the voxel it receives.
 */
export class VoxelFactory {
    private readonly engine: EngineContext;

    constructor(props: VoxelFactoryProps) {
        const { engine } = props;
        this.engine = engine;
    }

    getVoxel = (id: string): Mesh => {
        const voxel = createBox(this.engine, { size: 1 });
        voxel.name = id;
        voxel.pickable = false;
        return voxel;
    };
}
