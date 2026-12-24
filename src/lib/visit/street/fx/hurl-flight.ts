/**
 * What is thrown at you on the runs, as it is drawn (`ways/hurl.ts` says what and when): each kind a
 * few boxes, flying its arc to you and on past, as a mover. The street seeks the one in the air.
 */
import type { Mover, MoverSwarm, Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { CAR, DRONE } from '#lib/visit/street/town/sky';
import { CHASE_WAYS, type ChaseWay } from '#lib/visit/street/ways/street-chase';
import { FIRST_HURL, hurlAt, hurlPath, hurlsOf, HURL_SLOT, DODGE_SECONDS, type Hurl, type HurlKind, type HurlPath, type HurlPhase } from '#lib/visit/street/ways/hurl';
import type { Vec3Tuple } from '#lib/engine/math/math';

/** What each kind is drawn with. */
const CRATE: readonly Part[] = [
    { at: [0, 0, 0], size: [1.6, 1.6, 1.6], material: Material.Wood },
    { at: [0, 0.82, 0], size: [1.2, 0.1, 1.2], material: Material.Trim }
];
const SIGN: readonly Part[] = [
    { at: [0, 0, 0], size: [0.3, 1.6, 3.4], material: Material.Billboard },
    { at: [0.2, 0, 0], size: [0.1, 1.2, 3], material: Material.Neon }
];
const ARM: readonly Part[] = [
    { at: [0, 0, 0], size: [0.9, 0.9, 7], material: Material.Tendril },
    { at: [0, 0, 3.8], size: [1.2, 1.2, 1], material: Material.Tendril }
];
const HURL_PARTS: Readonly<Record<HurlKind, readonly Part[]>> = { car: CAR, crate: CRATE, drone: DRONE, sign: SIGN, arm: ARM, object: CRATE };

/** How many points a flight is drawn through. */
const STEPS = 10;

/** The flight of one thing thrown, as a mover: along its arc to you and on past, at the pace that reaches you as its window ends. */
const hurlMover = (path: HurlPath, hurl: Hurl, seed: number): Mover => {
    const reach = hurl.tell + hurl.window;
    const way = Array.from({ length: STEPS + 1 }, (_, i) => hurlAt(path, hurl, (reach * 1.6 * i) / STEPS));
    const long = Math.hypot(path.land[0] - path.from[0], path.land[2] - path.from[2]);
    return { way, speed: long / reach, from: 0, seed, parts: HURL_PARTS[hurl.kind] };
};

/** Every thing that may be thrown in the chase, each with where it is thrown (its way, none for the first) and its mover. */
export const hurlMovers = (): { way: ChaseWay | undefined; id: number; mover: Mover }[] => [
    { way: undefined, id: FIRST_HURL.id, mover: hurlMover(hurlPath(undefined, FIRST_HURL), FIRST_HURL, 0.41) },
    ...CHASE_WAYS.flatMap((way) => hurlsOf(way).map((hurl) => ({ way, id: hurl.id, mover: hurlMover(hurlPath(way, hurl), hurl, 0.41 + hurl.id * 0.2) })))
];

export type ThrownProps = {
    movers: ReturnType<typeof hurlMovers>;
    swarm: MoverSwarm;
    /** Lets the deck lock on the thing in the air (by slot), or let go (none). */
    throwing: (slot: number, at: Vec3Tuple | undefined) => void;
    /** Whether the street is on show. */
    shown: () => boolean;
};

/** The thing thrown at you now (`RUN-HURL`): where it is, and its flight drawn. */
export class Thrown {
    private on: { slot: number; t: number; phase: HurlPhase; hurl: Hurl; path: HurlPath; rate: number } | undefined;

    constructor(private readonly props: ThrownProps) {}

    /** A thing thrown has moved on: told, it is thrown; over, it goes as it went. */
    moved = ({ way, id, slot, phase }: { way: ChaseWay | undefined; id: number; slot: number; phase: HurlPhase }) => {
        if (phase === 'telling') {
            const hurl = (way ? hurlsOf(way) : [FIRST_HURL]).find((h) => h.id === id);
            this.on = hurl && { slot, t: 0, phase, hurl, path: hurlPath(way, hurl), rate: 1 };
        } else if (this.on?.slot === slot) {
            this.on.phase = phase;
            // cleared: it comes on to you so as to pass under the hop (or over the slide) at its middle, not before it
            if (phase === 'cleared') this.on.rate = Math.max(1, (this.on.hurl.tell + this.on.hurl.window - this.on.t) / (DODGE_SECONDS / 2));
        }
    };

    /** Where it is now, and the seconds before it reaches you (none: nothing is in the air). */
    at = () => {
        const on = this.on;
        if (!on || !this.props.shown() || on.phase === 'shot' || on.phase === 'gone') return undefined;
        return { at: hurlAt(on.path, on.hurl, on.t), left: Math.max(0, on.hurl.tell + on.hurl.window - on.t), slot: on.slot, from: on.path.from };
    };

    /** Carried along its flight: to you, and on past if it missed; gone once shot or done with. */
    fly = (wall: number) => {
        const { swarm, movers, throwing } = this.props;
        const on = this.on;
        const shown = this.props.shown();
        if (on) on.t += wall * (on.t < on.hurl.tell + on.hurl.window ? on.rate : 1);
        const reach = on ? on.hurl.tell + on.hurl.window : 0;
        const over = !on || on.phase === 'shot' || on.phase === 'gone' || (on.phase === 'hit' && on.t >= reach) || on.t >= reach * 1.6;
        if (on) throwing(on.slot, over || !shown ? undefined : hurlAt(on.path, on.hurl, on.t));
        if (over) this.on = undefined;
        swarm.skin.setActive(!over && shown);
        if (over || !shown) return;
        swarm.seek(on.t);
        const mine = movers[on.slot - HURL_SLOT]?.mover;
        swarm.update(0, (mover) => mover !== mine);
    };
}
