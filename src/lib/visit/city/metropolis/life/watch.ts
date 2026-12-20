/**
 * The tower's eye, and the Watcher's hold on the city: how open its lid is, how hard it stares,
 * and where it looks. The realm draws the eye; this decides what it is doing.
 */
import type { HostEye } from '#lib/engine/scene/realm';
import type { LatticeSkin } from '#lib/engine/voxels/lattice/lattice-skin';
import { eyeMood, huntLevel, type WatcherSnapshot } from '#lib/kit/watcher';
import type { Live } from '#lib/sims/system';
import type { WardId } from '#lib/sims/topology';
import { towerEye } from '#lib/visit/city/metropolis/skyline/spires';
import type { CityView } from './cityrig';
import { BUILDINGS, placeOf } from '#lib/visit/city/metropolis/nav/plan';

const LID_LAG = 0.5;

type TowerHostProps = { watch: EyeWatch };

/** The tower's eye as the Watcher's host: placed on the tower, looking where the city says. */
export class TowerHost implements HostEye {
    readonly placement: HostEye['placement'];
    readonly drawn = true;

    constructor(private readonly props: TowerHostProps) {
        const eye = towerEye();
        this.placement = {
            centre: [eye.x, eye.y, eye.z],
            size: eye.radius,
            right: [0, 0, -1],
            up: [0, 1, 0],
            normal: [-1, 0, 0]
        };
    }

    // the eye looks toward whichever ward is doing worst, and straight out when all is well
    get screen(): [number, number] {
        return this.props.watch.gaze();
    }
}

export type EyeWatchProps = {
    engine: Live;
    view: CityView;
    /** The skins that bristle as the hunt closes in. */
    menaced: readonly LatticeSkin[];
};

export class EyeWatch {
    /** The tower's lid (1 shut) and stare. */
    eye = { lid: 1, stare: 0 };
    /** How closely the Watcher hunts (0 to 1). */
    watched = 0;

    constructor(private readonly props: EyeWatchProps) {}

    /** React to what the Watcher is doing: the tower's eye follows it. */
    watch = (snapshot: WatcherSnapshot, dt: number) => {
        this.watched = huntLevel(snapshot);
        for (const skin of this.props.menaced) skin.setMenace(this.watched);
        const idle = snapshot.phase === 'dormant' && !snapshot.encounter && !snapshot.traced;
        const wanted = idle ? { lid: 1, stare: 0 } : eyeMood(snapshot);
        const a = 1 - Math.exp(-dt / LID_LAG);
        this.eye = {
            lid: this.eye.lid + (Math.max(idle ? 1 : 0.3, wanted.lid) - this.eye.lid) * a,
            stare: this.eye.stare + (wanted.stare - this.eye.stare) * a
        };
    };

    /** The eye as the arrival's staging has it, or (none) as it was. */
    hold = (stage: { lid: number; stare: number } | undefined) => {
        if (stage) this.eye = { lid: stage.lid, stare: stage.stare };
    };

    /** The eye was away while you were: it opens again as you come home. */
    reopen = () => {
        this.eye = { lid: 0, stare: 0 };
    };

    /** Where the eye looks: toward the ward with the most machines in trouble, if any. */
    gaze = (): [number, number] => {
        const { engine, view } = this.props;
        const trouble = new Map<WardId, number>();
        for (const b of BUILDINGS) {
            const bad = !engine.isUp(b.machine) ? 1 : engine.isSlow(b.machine) ? 0.5 : 0;
            if (bad) trouble.set(b.ward, (trouble.get(b.ward) ?? 0) + bad);
        }
        const [worst] = [...trouble].sort((a, b) => b[1] - a[1])[0] ?? [];
        if (!worst) return [0, 0.3];
        const away = placeOf(worst).centre[0] - placeOf(view.here).centre[0];
        return [Math.max(-1, Math.min(1, away / 500)) * 0.9, 0.3];
    };
}
