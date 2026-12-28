import type { Rgb } from '#lib/content/locations';
import { rng } from '#lib/core/data/rng';
import { inView } from '#lib/engine/cameras/head';
import { type Beam } from '#lib/engine/effects/light/beam';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { FigureSwarm, Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { CLEAR, CREW, CREW_WHO, crewAt, crewOn, laserTime, LASER, LASER_GAIN, missed, POINTER, SEEN, type CrewWho } from './crew';
import { CrewLaser } from './laser';

export type CrewProps = {
    /** The two of them drawn, in the order of `CREW_WHO`. */
    swarm: FigureSwarm;
    beams: Readonly<Record<CrewWho, Beam>>;
    /** Less motion asked for: they hang still and fire nothing. */
    steady: boolean;
};

/** A colour of the crew, over-bright for the beam. */
const lit = ([r, g, b]: Rgb): Rgb => [r * LASER_GAIN, g * LASER_GAIN, b * LASER_GAIN];

/** What the street tells them each frame. */
export type CrewView = {
    eye: Vec3Tuple;
    gaze: Vec3Tuple | undefined;
    /** Whether the street is on show, and the beat it is at (they are seen only in the chase: `crewOn`). */
    shown: boolean;
    at: string | undefined;
    /** What is in the air at you: where it is and the seconds before it reaches you. */
    thrown: { at: Vec3Tuple; left: number; slot: number } | undefined;
    /** The people of the street that may be cleared, each where it is drawn (never a process: those are the visitor's to kill). */
    bodies?: readonly { slot: number; at: Vec3Tuple }[];
};

/** VESPER and ORIN: hover above, fire at what comes. */
export class Crew {
    private time = 0;
    /** Where each points, down the way it advises (`crewPoints`): set when the ways are offered. */
    points: Partial<Record<CrewWho, Vec3Tuple>> = {};
    /** Told when a laser takes a person of the street (the street sets it): they dissolve and are gone. */
    cleared: (slot: number, who: CrewWho) => void = () => undefined;
    /** One laser each, and the thing each last fired at (so it fires once at each). */
    private readonly lasers: Readonly<Record<CrewWho, CrewLaser>> = { vesper: new CrewLaser(), orin: new CrewLaser() };
    private readonly firedAt: Record<CrewWho, number | undefined> = { vesper: undefined, orin: undefined };
    /** The next person to clear: seconds to wait, whose turn, and the one under the laser now. */
    private readonly random = rng(61);
    private wait: number = CLEAR.first;
    private turn = 0;
    private clearing: { who: CrewWho; slot: number; at: Vec3Tuple; t: number; taken: boolean } | undefined;

    constructor(private readonly props: CrewProps) {}

    /** One frame: where they hover, and which lasers are on. */
    step = (dt: number, view: CrewView) => {
        const { swarm, beams, steady } = this.props;
        const chasing = crewOn(view.shown, view.at);
        swarm.skin.setActive(chasing);
        if (!chasing) {
            this.clearing = undefined;
            this.wait = CLEAR.first;
            for (const who of CREW_WHO) beams[who].set(undefined, dt);
            return;
        }
        if (!steady) this.time += dt;
        const places = CREW_WHO.map((who) => crewAt(who, view.eye, view.gaze, this.time));
        // one that advises a way turns to it, and points: a faint line in their colour from the hand down it
        const stances: Stance[] = places.map(({ at, facing }, i) => {
            const to = this.points[CREW_WHO[i]];
            const dx = to ? to[0] - at[0] : 0;
            const dz = to ? to[2] - at[2] : 0;
            const length = Math.hypot(dx, dz);
            return { at, facing: to && length > 1 ? [dx / length, dz / length] : facing };
        });
        swarm.update(dt, stances);
        this.pick(dt, view);
        CREW_WHO.forEach((who, i) => {
            const laser = this.lasers[who];
            const { thrown } = view;
            const hand: Vec3Tuple = [places[i].at[0], places[i].at[1] + 1.4, places[i].at[2]];
            if (this.clearing?.who === who) return void beams[who].set(this.clears(this.clearing, laser, hand, view, dt), dt);
            // aimed at a thing once, as it comes to its moment (VESPER's, then ORIN's)
            if (!steady && thrown && this.firedAt[who] !== thrown.slot && laserTime(who, thrown.left) >= 0) {
                this.firedAt[who] = thrown.slot;
                laser.fire();
            }
            if (!thrown) {
                laser.clear();
                this.firedAt[who] = undefined;
            }
            laser.step(dt);
            const pointing = this.points[who];
            // not firing: pointing down the way they advise, if they do
            if (!steady && pointing && !(thrown && laser.live))
                return void beams[who].set({ apex: hand, tip: pointing, radius: POINTER.radius, power: POINTER.power, tint: CREW[who].tint }, dt);
            if (steady || !thrown || !laser.live) return void beams[who].set(undefined, dt);
            const t = laserTime(who, thrown.left);
            const target = thrown.at;
            // never a beam at what is behind you: it is only ever seen where you look
            if (view.gaze && !inView(view.eye, view.gaze, target, SEEN)) return void beams[who].set(undefined, dt);
            beams[who].set(
                { apex: hand, tip: [target[0], target[1] + missed(who, t), target[2]], radius: laser.now.radius, power: laser.now.power, tint: lit(CREW[who].tint) },
                dt
            );
        });
    };

    /** Now and then, with nothing in the air at you, one of them takes a person ahead. */
    private pick = (dt: number, view: CrewView) => {
        if (this.props.steady || this.clearing || view.thrown) return;
        this.wait -= dt;
        if (this.wait > 0) return;
        const { eye, gaze } = view;
        const near = (view.bodies ?? []).filter(({ at }) => {
            const far = Math.hypot(at[0] - eye[0], at[2] - eye[2]);
            return far >= CLEAR.near && far <= CLEAR.far && !!gaze && inView(eye, gaze, at, 0);
        });
        const chosen = near[Math.floor(this.random() * near.length)];
        if (!chosen) {
            this.wait = 1;
            return;
        }
        const who = CREW_WHO[this.turn++ % CREW_WHO.length];
        this.clearing = { who, slot: chosen.slot, at: chosen.at, t: 0, taken: false };
        this.lasers[who].fire();
        this.wait = CLEAR.gap[0] + this.random() * (CLEAR.gap[1] - CLEAR.gap[0]);
    };

    /** The laser at the one being cleared: it takes them as it fires, and goes with the fade. */
    private clears = (one: NonNullable<Crew['clearing']>, laser: CrewLaser, hand: Vec3Tuple, view: CrewView, dt: number) => {
        laser.step(dt);
        one.t += dt;
        one.at = view.bodies?.find((b) => b.slot === one.slot)?.at ?? one.at;
        if (!one.taken && one.t >= LASER.aim) {
            one.taken = true;
            this.cleared(one.slot, one.who);
        }
        if (!laser.live) {
            this.clearing = undefined;
            return undefined;
        }
        if (view.gaze && !inView(view.eye, view.gaze, one.at, SEEN)) return undefined;
        return { apex: hand, tip: one.at, radius: laser.now.radius, power: laser.now.power, tint: lit(CREW[one.who].tint) };
    };
}
