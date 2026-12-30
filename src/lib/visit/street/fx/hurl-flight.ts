/**
 * What is thrown at you on the runs, as it is drawn (`ways/hurl.ts` says what and when): each kind a
 * few boxes, flying its arc to you and on past, as a mover. The street seeks the one in the air.
 */
import type { Mover, MoverSwarm, Part } from '#lib/engine/voxels/figures/movers';
import { Material } from '#lib/engine/voxels/town';
import { CAR, DRONE } from '#lib/visit/street/town/sky';
import { CHASE_WAYS, type ChaseWay } from '#lib/visit/street/ways/street-chase';
import {
    boltAt,
    firedAt,
    FIRST_HURL,
    FLIER_SEEN,
    THROWN_SEEN,
    hurlAt,
    hurlPath,
    hurlsOf,
    HURL_SLOT,
    DODGE_SECONDS,
    type Hurl,
    type HurlKind,
    type HurlPath,
    type HurlPhase
} from '#lib/visit/street/ways/hurl';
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
const STEPS = 24;

/** A bolt a flier fires: a short hot needle along its way. */
const BOLT: readonly Part[] = [
    { at: [0, 0, 0], size: [1.8, 0.3, 0.3], material: Material.Neon },
    { at: [-1.2, 0, 0], size: [0.9, 0.2, 0.2], material: Material.Tendril }
];

const lengthOf = (way: readonly Vec3Tuple[]) => way.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - way[i - 1][0], p[2] - way[i - 1][2]) : 0), 0);

/** The flight of one thing thrown, as a mover: along its way to you and on past, at the pace that carries it all the way in its time. */
const hurlMover = (path: HurlPath, hurl: Hurl, seed: number): Mover => {
    const reach = hurl.tell + hurl.window;
    // a flier is seen only to just after its window ends; it flies in and back in `reach`, a stillness after
    const seen = hurl.kind === 'drone' ? FLIER_SEEN : THROWN_SEEN;
    const way = Array.from({ length: STEPS + 1 }, (_, i) => hurlAt(path, hurl, (reach * seen * i) / STEPS));
    return { way, speed: lengthOf(way) / (hurl.kind === 'drone' ? reach : reach * seen) || 1, from: 0, seed, parts: HURL_PARTS[hurl.kind] };
};

/** The bolt a flier fires, as a mover: it sits at the flier until it fires, then goes to you and on past. */
const boltMover = (path: HurlPath, hurl: Hurl, seed: number): Mover | undefined => {
    if (hurl.kind !== 'drone') return undefined;
    const [from, to] = [firedAt(hurl), (hurl.tell + hurl.window) * FLIER_SEEN];
    const way = Array.from({ length: 9 }, (_, i) => boltAt(path, hurl, from + ((to - from) * i) / 8)!);
    const speed = lengthOf(way) / (to - from) || 1;
    return { way, speed, from: -speed * from, seed, parts: BOLT };
};

/** Every thing that may be thrown in the chase, each with where it is thrown (its way, none for the first), its mover, and a flier's bolt. */
export const hurlMovers = (): { way: ChaseWay | undefined; id: number; mover: Mover; bolt?: Mover; firedAt?: number }[] => {
    const one = (way: ChaseWay | undefined, hurl: Hurl, seed: number) => {
        const path = hurlPath(way, hurl);
        return { way, id: hurl.id, mover: hurlMover(path, hurl, seed), bolt: boltMover(path, hurl, seed + 0.07), firedAt: hurl.kind === 'drone' ? firedAt(hurl) : undefined };
    };
    return [one(undefined, FIRST_HURL, 0.41), ...CHASE_WAYS.flatMap((way) => hurlsOf(way).map((hurl) => one(way, hurl, 0.41 + hurl.id * 0.2)))];
};

export type ThrownProps = {
    movers: ReturnType<typeof hurlMovers>;
    swarm: MoverSwarm;
    /** Lets the deck lock on the thing in the air (by slot), or let go (none). */
    throwing: (slot: number, at: Vec3Tuple | undefined) => void;
    /** The street: whether it is on show. */
    street: { readonly shown: boolean };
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
        if (!on || !this.props.street.shown || on.phase === 'shot' || on.phase === 'gone') return undefined;
        return { at: hurlAt(on.path, on.hurl, on.t), left: Math.max(0, on.hurl.tell + on.hurl.window - on.t), slot: on.slot, from: on.path.from };
    };

    /** Carried along its flight: to you, and on past if it missed; gone once shot or done with. */
    fly = (wall: number) => {
        const { swarm, movers, throwing } = this.props;
        const on = this.on;
        const shown = this.props.street.shown;
        if (on) on.t += wall * (on.t < on.hurl.tell + on.hurl.window ? on.rate : 1);
        const reach = on ? on.hurl.tell + on.hurl.window : 0;
        const over =
            !on || on.phase === 'shot' || on.phase === 'gone' || (on.phase === 'hit' && on.t >= reach) || on.t >= reach * (on.hurl.kind === 'drone' ? FLIER_SEEN : THROWN_SEEN);
        if (on) throwing(on.slot, over || !shown ? undefined : hurlAt(on.path, on.hurl, on.t));
        if (over) this.on = undefined;
        swarm.skin.setActive(!over && shown);
        if (over || !shown) return;
        swarm.seek(on.t);
        const mine = movers[on.slot - HURL_SLOT];
        // a flier's bolt is drawn from the moment it is fired
        const fired = mine?.bolt && mine.firedAt !== undefined && on.t >= mine.firedAt;
        swarm.update(0, (mover) => mover !== mine?.mover && !(fired && mover === mine?.bolt));
    };
}
