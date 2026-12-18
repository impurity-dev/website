/**
 * The air over the city: the fog, tinted by how far the change has reached; the lanterns that
 * light what is round the eyes; and the swinging searchlights of the calm night.
 */
import { construct, type Make } from '#lib/core/make';
import type { SceneContext } from '@babylonjs/lite';
import { LAMP_COUNT } from '#lib/engine/effects/lamps';
import type { Spot } from '#lib/engine/effects/spotlights';
import type { Rgb } from '#lib/content/locations';
import { Beam } from '#lib/engine/effects/beam';
import type { Turn } from '#lib/engine/effects/turn';
import type { RealmTheme } from '#lib/engine/scene/realm';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import type { LatticeSkin } from '#lib/engine/voxels/lattice-skin';
import { TOWNS, lanternsOf } from '#lib/visit/city/metropolis/wards/towns';
import { SEARCHLIGHTS, searchlightsAt } from '#lib/visit/city/metropolis/weather/searchlights';
import type { Construction } from './construction';
import type { CityView } from './cityrig';
import type { District } from './metropolis';

/** Where the air is judged when no district says: the harbour. */
export const HARBOUR_AIR: Vec3Tuple = [-624, 0, -8];

const LANTERN = { reach: 20, far: 120, dim: 0.12, colour: [1, 0.55, 0.2] } as const satisfies {
    reach: number;
    far: number;
    dim: number;
    colour: Rgb;
};

/** The calm world's air: a wet, dreary haze, lit faintly by the neon it hangs in. */
const CALM_FOG = [0.02, 0.034, 0.05] as const;
const CALM_FOG_DENSITY = 0.0115;

export type AtmosphereProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    theme: RealmTheme;
    turn: Turn;
    districts: readonly District[];
    /** Every ward's buildings: the lanterns light them. */
    towns: readonly { skin: LatticeSkin }[];
    construction: Construction;
    view: CityView;
};

export class Atmosphere {
    protected readonly make: Make;
    /** The searchlights, a beam each (the realm owns them). */
    readonly searchlights: Beam[];
    private readonly lanterns: readonly Vec3Tuple[] = TOWNS.flatMap(lanternsOf);
    private lanternClock = 0;
    private lightClock = 0;

    constructor(private readonly props: AtmosphereProps) {
        this.make = props.make ?? construct;
        const { scene, shaders } = props;
        this.searchlights = Array.from({ length: SEARCHLIGHTS }, (_, i) => this.make(Beam, { scene, shaders, name: `searchlight-${i}`, tint: [0.2, 0.8, 1] }));
    }

    /**
     * The air where we stand out on the water: a thick, rain-soaked haze while the world is calm,
     * lit by the street's neon, the thinner crimson smog once the change has reached it.
     */
    tintFog = (active: boolean) => {
        const { scene, theme, turn, districts } = this.props;
        if (!active || !scene.fog) return;
        const [x, , z] = districts[0]?.airAt ?? HARBOUR_AIR;
        const anger = turn.angerAt(x, z);
        theme.fogColor.forEach((angry, i) => {
            scene.fog!.color[i] = CALM_FOG[i] + (angry - CALM_FOG[i]) * anger;
        });
        scene.fog.density = districts.map((d) => d.air?.()).find((a) => a !== undefined) ?? CALM_FOG_DENSITY + (theme.fogDensity - CALM_FOG_DENSITY) * anger;
        // the banks ride in the fog's `end` (`fog.wgsl`)
        scene.fog.end = districts.map((d) => d.banks?.()).find((b) => b !== undefined) ?? theme.banks!;
    };

    /** The lanterns nearest the eyes (those the build has reached) light what is round them. */
    lightLanterns = (dt: number) => {
        const { view, construction, towns } = this.props;
        this.lanternClock += dt;
        if (this.lanternClock < 0.1) return;
        this.lanternClock = 0;
        const [ex, ey, ez] = view.pose.position;
        const near: { at: Vec3Tuple; d: number }[] = [];
        for (const at of this.lanterns) {
            const d = (at[0] - ex) ** 2 + (at[1] - ey) ** 2 + (at[2] - ez) ** 2;
            if (d < LANTERN.far ** 2 && construction.sinceBuilt(at) > 0) near.push({ at, d });
        }
        near.sort((a, b) => a.d - b.d);
        const lamps: Spot[] = near.slice(0, LAMP_COUNT).map(({ at }) => ({ at, radius: LANTERN.reach, colour: LANTERN.colour }));
        for (const t of towns) t.skin.setLamps(lamps, lamps.length ? LANTERN.dim : 0);
    };

    /** The shafts swing while the night is calm, and stand only where the build has reached. */
    sweep = (dt: number, still: boolean) => {
        this.lightClock += dt;
        searchlightsAt(this.lightClock).forEach((shaft, i) => {
            const power = shaft.power * (still ? this.props.construction.solid(shaft.apex) : 0);
            this.searchlights[i].set(power > 0 ? { ...shaft, power } : undefined, dt);
        });
    };

    /** All the shafts out. */
    putOut = () => {
        for (const light of this.searchlights) light.set(undefined, 0);
    };
}
