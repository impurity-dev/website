/**
 * The street as it is drawn: its cubes (one skin, the `town` shader), the train over the rail,
 * the steam off the stall and the signs. It stands in the city's world and turns with it, but
 * the city knows it only as a district it was handed (`District` in `visit/city/realm`): it is
 * made here and given to the city by whoever builds the world.
 */
import type { SceneContext } from '@babylonjs/lite';
import type { Rgb } from '$lib/content/locations';
import { BUILD, builtAt } from '$lib/engine/effects/build';
import { SteamPlume } from '$lib/engine/effects/steam';
import type { Turn } from '$lib/engine/effects/turn';
import type { HungSign } from '$lib/engine/scene/realm';
import type { ShaderManager } from '$lib/engine/shaders/manager';
import { DisposableManager } from '$lib/engine/shared/disposable';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { LatticeSkin } from '$lib/engine/voxels/lattice-skin';
import { VoxelManager } from '$lib/engine/voxels/manager';
import { streetCubes, type Packed } from './cubes';
import { standAt } from './stands';
import { SIGNS, STALL_STEAM, trainAt } from './street';

/** The street's own light while calm: the neon and the wash on its lower walls. */
const CALM: Rgb = [0.25, 0.85, 1];
/** Its light once the world has turned. */
const ANGRY: Rgb = [1, 0.04, 0.07];

export class StreetSet {
	/** The ward it lies beside: drawn only while that ward is near. */
	readonly ward = 'harbour';
	/** Where its air is judged: the fog is the street's, calm or turned, as it is here. */
	readonly airAt: Vec3Tuple = standAt('mouth').position;
	private readonly disposable = new DisposableManager();
	private readonly skin: LatticeSkin;
	private readonly steam: SteamPlume;
	/** How long it has stood: what its train runs to. */
	private time = 0;

	/** Made once its cubes are packed (off the page, in `cubes.ts`). */
	static create = async ({ scene, shaders }: { scene: SceneContext; shaders: ShaderManager }) =>
		new StreetSet({ scene, shaders }, await streetCubes());

	private constructor(
		{ scene, shaders }: { scene: SceneContext; shaders: ShaderManager },
		cubes: Packed
	) {
		this.skin = new LatticeSkin({
			scene,
			shaders,
			voxelManager: new VoxelManager({ engine: scene.surface.engine }),
			cells: cubes,
			accent: ANGRY,
			calm: CALM,
			name: 'street',
			shader: 'town',
			sway: 4
		});
		this.steam = new SteamPlume({
			scene,
			shaders,
			name: 'stall-steam',
			options: { ...STALL_STEAM, puffs: 24, life: 3.2, rise: 6, size: 2.2, strength: 0.18 }
		});
		this.disposable.add(this.skin);
		this.disposable.add(this.steam);
	}

	/** Its skins, turned, built and undone with the city's. */
	skins = (): LatticeSkin[] => [this.skin];

	setActive = (active: boolean) => {
		this.skin.setActive(active);
		this.steam.setActive(active);
	};

	update = (dt: number) => {
		this.time += dt;
		this.skin.setTrain(trainAt(this.time));
		this.skin.update(dt);
		this.steam.update(dt);
	};

	/**
	 * Its signs, red as far as the change has reached each; while the world is being built,
	 * only those the build has reached.
	 */
	signs = (turn: Turn, building: { elapsed: number; focus: Vec3Tuple } | undefined): HungSign[] =>
		SIGNS.filter(
			({ at }) => !building || building.elapsed > builtAt(building.focus, at) + BUILD.pop
		).map(({ at, ...sign }) => ({ ...sign, at, anger: turn.angerAt(at[0], at[2]) }));

	dispose = () => this.disposable.dispose();
}
