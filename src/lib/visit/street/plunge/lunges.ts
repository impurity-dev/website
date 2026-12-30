/**
 * The ways one of the tentacle people comes for you, each its own object (plan 07, owner 2026-12-28: every entity of the chase is
 * encapsulated and composable, none of them a `kind` switched on in someone else's code). A lunge is made when a fight begins,
 * keeps its own clock, and says where its chaser is by `place`; what it may do when struck, killed or done is its own to say
 * (`stops`, `lands`, `attacks`, `done`), so the pack asks it and never looks at what it is. Pure: where each one is, nothing more.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { CLIMB, climbedAt, DROP, ENTER, leapOf, PACK, POUNCE, RUSH, THROWN } from './encounters';

/** One of them as the pack places it: where, which way, how far it has run, how torn, how hard its tentacles whip. */
export type Chaser = {
    at: Vec3Tuple;
    facing: [x: number, z: number];
    /** How far it has run, for its legs; and how lately it came into being (1: only now). */
    walked: number;
    glitch: number;
    /** How hard its tentacles whip at you, 0 (as it runs) to 1 (a fight coming for you). */
    whip?: number;
    /** Riding something that is not the ground (the wrecked car): not pushed from you, and not dropped over ground that has fallen. */
    carried?: boolean;
};

/** What every lunge is told of you: where your feet are, and the way you run. */
export type Runner = { you: Vec3Tuple; ahead: [x: number, z: number] };

/** Where it begins and where you are. */
export type AimProps = { from: Vec3Tuple; to: Vec3Tuple };

/** The flat line from `from` to you: how far, and the way along it. */
export class Aim {
    readonly dx: number;
    readonly dz: number;
    readonly far: number;
    readonly ux: number;
    readonly uz: number;

    constructor(props: AimProps) {
        const { from, to } = props;
        [this.dx, this.dz] = [to[0] - from[0], to[2] - from[2]];
        this.far = Math.hypot(this.dx, this.dz) || 1;
        [this.ux, this.uz] = [this.dx / this.far, this.dz / this.far];
    }

    /** `from` moved `along` this line (toward you, positive), lifted to `y`. */
    along(from: Vec3Tuple, along: number, y: number): Vec3Tuple {
        return [from[0] + this.ux * along, y, from[2] + this.uz * along];
    }
}

/** A way one comes for you. */
export abstract class Lunge {
    /** Seconds it has gone on (on the fight's own clock, slowed or hurried by the chase's pressure). */
    t = 0;
    /** Killed: it hangs where it was hit, in the world (`frozen`), not where it would be as you run on. */
    still = false;
    frozen: Chaser | undefined;

    /** Whether a kill stops it where it was (a thrown one is already going, and the slider cannot be killed). */
    readonly stops: boolean = true;
    /** Whether it comes back among the rest when its fight is over. */
    readonly lands: boolean = true;
    /** Whether it is one coming at you now (the visor tracks it). */
    readonly attacks: boolean = true;

    /** Where it is, as the pack has it (`chaser`), in this lunge. */
    abstract place(chaser: Chaser, runner: Runner): Chaser;

    /** Whether it waits, unseen, and runs no clock until it is shown. */
    protected readonly unseen: boolean = false;

    /** Whether it is over and the one goes back to the pack. */
    get done() {
        return false;
    }

    /** Time passes, `dt` of the fight's own (already quickened by the chase's pressure). */
    step(dt: number, shown: boolean) {
        if (!this.still && (shown || !this.unseen)) this.t += dt;
    }

    /** Struck: what it becomes (none: nothing happens to it). */
    struck(): Lunge | undefined {
        return undefined;
    }

    /** Let go of its ledge: what it becomes (none: it is not on one). */
    released(): Lunge | undefined {
        return undefined;
    }

    /** Whether it waits, crouched, on a ledge. */
    get perched() {
        return false;
    }
}

type ChargeProps = { out?: number };

/** Coming at you out of the pack, or charging from `out` along your way (ahead: positive, behind: negative). */
abstract class Charge extends Lunge {
    readonly out?: number;

    constructor(props: ChargeProps = {}) {
        super();
        this.out = props.out;
    }

    /** How near your feet it ends. */
    protected abstract readonly short: number;
    /** How far it has got, 0 to 1. */
    protected abstract progress(): number;
    /** How high it is lifted off the straight line at `k`. */
    protected abstract arc(k: number): number;
    /** How far back and up it is thrown (nothing, but when struck). */
    protected thrown() {
        return { back: 0, up: 0 };
    }
    protected glitchOf(base: number) {
        return Math.max(base, POUNCE.torn);
    }
    protected whipOf(k: number) {
        return k;
    }

    place(pack: Chaser, { you, ahead }: Runner): Chaser {
        // charging: it sets out `out` along the way you are running, in the haze ahead or the open street behind
        const chaser: Chaser = this.out !== undefined ? { ...pack, at: [you[0] + ahead[0] * this.out, you[1], you[2] + ahead[1] * this.out] } : pack;
        const aim = new Aim({ from: chaser.at, to: you });
        const reach = Math.max(0, aim.far - this.short) / aim.far;
        const k = this.progress();
        const { back, up } = this.thrown();
        return {
            at: [
                chaser.at[0] + aim.dx * reach * k - aim.ux * back,
                chaser.at[1] + (you[1] - chaser.at[1]) * k + this.arc(k) + up,
                chaser.at[2] + aim.dz * reach * k - aim.uz * back
            ],
            facing: [aim.ux, aim.uz],
            walked: this.out !== undefined ? this.t * PACK.fastest : chaser.walked,
            // it tears at its edges as it comes: seen against the red city
            glitch: this.glitchOf(chaser.glitch),
            whip: this.whipOf(k)
        };
    }
}

/** It stops, crouches, then leaps at you and comes down short of your feet. */
export class Pounce extends Charge {
    protected readonly short = POUNCE.short;
    protected progress() {
        return leapOf(this.t);
    }
    protected arc(k: number) {
        return POUNCE.high * 4 * k * (1 - k);
    }
}

/** It runs at you and stands inside your reach, a little lifted, until it has you or is struck. */
export class Rush extends Charge {
    protected readonly short = RUSH.reach;
    protected progress() {
        return Math.min(1, this.t / RUSH.close);
    }
    protected arc(k: number) {
        return RUSH.lift * k;
    }

    override struck(): Lunge {
        return new Thrown({ out: this.out });
    }
}

/** Struck: thrown back from where it stood in your reach, up and down again. */
export class Thrown extends Charge {
    protected readonly short = RUSH.reach;
    override readonly stops = false;
    override readonly lands = false;
    override readonly attacks = false;
    protected progress() {
        return 1;
    }
    protected arc() {
        return RUSH.lift;
    }
    protected override thrown() {
        const q = Math.min(1, this.t / THROWN.seconds);
        return { back: THROWN.far * (1 - (1 - q) ** 2), up: THROWN.high * 4 * q * (1 - q) };
    }
    protected override glitchOf(): number {
        return 1;
    }
    protected override whipOf(): number {
        return 0;
    }
}

/** It comes up over the wrecked car's back end, out of the dark below it, and along the aisle to your reach. */
export class Climb extends Charge {
    protected readonly short = CLIMB.short;
    protected progress() {
        return climbedAt(this.t);
    }
    /** Below the floor as it starts, up through it as it comes. */
    protected arc(k: number) {
        return -CLIMB.depth * (1 - k) ** 2;
    }
}

type RideProps = { at: Vec3Tuple };

/** Riding the wrecked car as it falls away behind you: wherever the car puts it, until the car is gone. */
export class Ride extends Lunge {
    override readonly stops = false;
    override readonly attacks = false;

    at: Vec3Tuple;

    constructor(props: RideProps) {
        super();
        this.at = props.at;
    }

    place(chaser: Chaser): Chaser {
        return { at: this.at, facing: [-1, 0], walked: 0, glitch: Math.max(chaser.glitch, POUNCE.torn), whip: 0.6, carried: true };
    }
}

/** Where it is to stand, and how far beyond it it sets out. */
export type BlockProps = { spot: Vec3Tuple; back: number };

/** Waiting beyond `spot`, unseen, then walking in to stand there in your way facing you. */
export class Block extends Lunge {
    protected override readonly unseen = true;
    private readonly spot: Vec3Tuple;
    /** How far beyond it it sets out. */
    private readonly back: number;

    constructor(props: BlockProps) {
        super();
        const { spot, back } = props;
        [this.spot, this.back] = [spot, back];
    }

    place(_: Chaser, { you }: Runner): Chaser {
        const aim = new Aim({ from: this.spot, to: you });
        const k = Math.min(1, (this.t * ENTER.speed) / this.back);
        const back = this.back * (1 - k);
        return {
            at: [this.spot[0] - aim.ux * back, this.spot[1], this.spot[2] - aim.uz * back],
            facing: [aim.ux, aim.uz],
            walked: k < 1 ? this.t * PACK.speed : 0,
            glitch: POUNCE.torn
        };
    }
}

type PerchProps = { from: Vec3Tuple };

/** On its ledge at `from`, crouched, out of the pack, until it is let go. */
export class Perch extends Lunge {
    override readonly attacks: boolean = false;

    protected readonly from: Vec3Tuple;

    constructor(props: PerchProps) {
        super();
        this.from = props.from;
    }

    override get perched() {
        return true;
    }

    override released(): Lunge | undefined {
        return new Drop({ from: this.from });
    }

    place(chaser: Chaser): Chaser {
        return dropping(chaser, this.from, 0);
    }
}

/** Dropping off its ledge, in behind you among the rest. */
export class Drop extends Perch {
    override readonly attacks = true;

    override get perched() {
        return false;
    }

    override released(): Lunge | undefined {
        return undefined;
    }

    override get done() {
        return this.t >= DROP.seconds;
    }

    override place(chaser: Chaser): Chaser {
        return dropping(chaser, this.from, this.t);
    }
}

/** `chaser` on its ledge at `from`, or `t` seconds into dropping off it to its place in the pack. */
const dropping = (chaser: Chaser, from: Vec3Tuple, t: number): Chaser => {
    const k = Math.min(1, t / DROP.seconds);
    const fall = k * k;
    return {
        at: [from[0] + (chaser.at[0] - from[0]) * k, from[1] + (chaser.at[1] - from[1]) * fall, from[2] + (chaser.at[2] - from[2]) * k],
        facing: chaser.facing,
        walked: chaser.walked,
        glitch: Math.max(chaser.glitch, POUNCE.torn)
    };
};
