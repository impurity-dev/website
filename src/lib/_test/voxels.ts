import { VoxelFactory } from '#lib/engine/voxels/lattice/factory';

/** A voxel maker for a test: its engine is a stand-in, so only a mocked `createBox` is ever called. */
export const fakeVoxels = () => new VoxelFactory({ engine: {} as never });
