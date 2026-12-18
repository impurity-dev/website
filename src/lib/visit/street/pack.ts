/**
 * The tentacle people on your heels. They go where you went: your own steps are kept as a trail
 * and they follow it, so every way you take is a way they can, with nothing to walk into. Pure:
 * where you stand in, where each of them is out.
 */
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { inView } from '#lib/engine/cameras/head';

export const PACK = {
    many: 8,
    /** How far behind you the first comes into being, and how far apart they run. */
    start: 14,
    apart: 2.2,
    /** To each side of the trail, at most. */
    aside: 2,
    /** How far back they are knocked as one of them is killed. */
    knock: 6,
    /** As near as they come, and as far as they are ever left. */
    near: 9,
    far: 30,
    /** Their speed (you run at 32), and as they take you. */
    speed: 26,
    pounce: 70,
    /** On top of you, and held off by the snow globe. */
    on: 3.5,
    held: 8,
    /** At the chase's height (`pressure` 1): as near as they come, as fast, and torn at the edges. */
    closest: 4.5,
    fastest: 34,
    torn: 0.3
} as const;

/** The pack at `pressure` (0, the chase's first leg, to 1, its last): nearer, faster, more torn. */
export const pressed = (pressure: number) => {
    const p = Math.max(0, Math.min(1, pressure));
    return {
        near: PACK.near + (PACK.closest - PACK.near) * p,
        speed: PACK.speed + (PACK.fastest - PACK.speed) * p,
        torn: PACK.torn * p
    };
};

/**
 * A pounce (a fight of the chase): one of them stops, crouches `crouch` seconds, then leaps at
 * you over `flight` seconds, `high` at the top of its arc, coming down `short` of your feet:
 * the window to kill it in; glitching at least `torn` all the while. On the world's clock.
 */
export const POUNCE = { crouch: 0.6, flight: 3.5, high: 4, short: 1.8, torn: 0.6 } as const;

/**
 * A rush (a fight: one gets inside your reach): it runs at you over `close` seconds and stands
 * `reach` from you, a little lifted, until it has you or is struck; struck, it is thrown `far`
 * back over `seconds`, up `high`, tearing apart.
 */
export const RUSH = { close: 1.2, reach: 2.2, lift: 0.4 } as const;
export const THROWN = { far: 9, high: 2.5, seconds: 0.5 } as const;

/**
 * Later in the chase they are quicker: at `pressure` 1 (its last leg) a fight's every part takes
 * this share less time (the window to type in, and the leap or rush that fills it).
 */
export const TIGHTER = 0.15;

/** The share of its time a fight takes at `pressure` (1 at the chase's start). */
export const quicknessOf = (pressure: number) => 1 - TIGHTER * Math.max(0, Math.min(1, pressure));

/**
 * One in your way comes from at least `back` beyond its spot, and far enough off (`fog`) to be lost
 * in the haze, and walks in at `speed`. Nothing of the pack ever appears in view: it is shown only
 * once it is out of it, or beyond the fog.
 */
export const ENTER = { back: 28, speed: 24, fog: 70 } as const;

/**
 * The one in the wrecked car (a fight): it slides back and forth along the aisle behind you,
 * `period` seconds a pass, between `far` and `near` of you; it can be shot only within `reach`.
 * Pure: where it is, and whether it is in reach, `t` seconds in.
 */
export const SLIDER = { period: 2.4, near: 2.6, far: 11, reach: 5 } as const;
export const slideDistance = (t: number) => SLIDER.near + (SLIDER.far - SLIDER.near) * (0.5 + 0.5 * Math.cos((2 * Math.PI * Math.max(0, t)) / SLIDER.period));
export const slideInReach = (t: number) => slideDistance(t) <= SLIDER.reach;

/** A husk dropping off a ledge into the pack: seconds it falls. */
export const DROP = { seconds: 0.7 } as const;

/** Seconds from a pounce beginning to its landing on you. */
export const POUNCE_SECONDS = POUNCE.crouch + POUNCE.flight;

/** How far through its leap a pounce is, `t` seconds in (0 crouching, 1 on you). */
export const leapOf = (t: number) => {
    const k = Math.max(0, Math.min(1, (t - POUNCE.crouch) / POUNCE.flight));
    // slow off the ground, faster as it comes
    return k * k * (2 - k) * 0.5 + k * 0.5;
};

/** A step is kept once this far from the last; further than `LEAP` at once, you were put there. */
const STEP = 0.8;
const LEAP = 15;

const apart = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

export type Chaser = {
    at: Vec3Tuple;
    facing: [x: number, z: number];
    /** How far it has run, for its legs; and how lately it came into being (1: only now). */
    walked: number;
    glitch: number;
};

export class Pack {
    /** Where you have been, and how far along each is. */
    private trail: { at: Vec3Tuple; along: number }[] = [];
    /** How far along the trail the first of them is. */
    private leader = 0;
    /** Which of them have been shown (one comes into being only out of view, then moves in). */
    private shown: boolean[] = [];
    /** Where the head is and looks, to keep what is made out of its view. */
    private view: { eyes: Vec3Tuple; target: Vec3Tuple } | undefined;
    private time = 0;
    private mode: 'chasing' | 'taking' | 'held' = 'chasing';
    /** How hard they press, 0 to 1 (the chase's leg). */
    private pressure = 0;
    /**
     * Those coming for you by name, not as the pack: leaping (`pounce`), rushing in (`rush`), or
     * thrown back by a blow (`thrown`); how long since; whether it was stopped where it was (killed).
     */
    private lunges = new Map<
        number,
        {
            kind: 'pounce' | 'rush' | 'thrown' | 'perched' | 'dropped' | 'blocking' | 'sliding';
            t: number;
            still: boolean;
            from?: Vec3Tuple;
            /** How far beyond `from` it sets out (one in your way). */
            back?: number;
        }
    >();

    get running() {
        return this.trail.length > 0;
    }

    /** Nobody, and nowhere been. */
    reset = () => {
        this.trail = [];
        this.shown = [];
        this.leader = 0;
        this.mode = 'chasing';
        this.lunges.clear();
    };

    /** After you from `here`; `behind` is a place at their backs to come at you from. */
    start = (here: Vec3Tuple, behind?: Vec3Tuple) => {
        this.reset();
        const from = behind ?? here;
        this.trail = [{ at: from, along: 0 }];
        if (behind) this.trail.push({ at: here, along: apart(behind, here) });
        this.leader = Math.max(0, this.length - PACK.start);
    };

    private get length() {
        return this.trail.at(-1)?.along ?? 0;
    }

    /** Where your feet are now. */
    see = (feet: Vec3Tuple) => {
        const last = this.trail.at(-1);
        if (!last) return;
        const far = apart(last.at, feet);
        if (far > LEAP) return this.start(feet);
        if (far >= STEP) this.trail.push({ at: feet, along: last.along + far });
    };

    /** You were caught: they have you, until you are thrown on. */
    take = () => void (this.mode = 'taking');
    /** The snow globe: they stop to look. */
    hold = () => void (this.mode = 'held');
    /** One of them put down: they fall back, never further than they are ever left. */
    push = () => void (this.leader = Math.max(this.length - PACK.far, this.leader - PACK.knock));
    /** The one in place `i` is another now: it comes into being out of view, back on the trail. */
    spawn = (i: number) => {
        this.shown[i] = false;
        this.lunges.delete(i);
    };
    /** Where the head is and looks now. */
    watch = (eyes: Vec3Tuple, target: Vec3Tuple) => void (this.view = { eyes, target });
    /** The one in place `slot` pounces on you. */
    pounce = (slot: number) => void this.lunges.set(slot, { kind: 'pounce', t: 0, still: false });
    /** The one in place `slot` slides about the car behind you, into your reach and out. */
    slide = (slot: number) => void this.lunges.set(slot, { kind: 'sliding', t: 0, still: false });
    /** The one in place `slot` rushes in, inside your reach. */
    rush = (slot: number) => void this.lunges.set(slot, { kind: 'rush', t: 0, still: false });
    /** The one in place `slot` is ahead of you, standing at `spot` in your way. */
    block = (slot: number, spot: Vec3Tuple) => {
        const back = this.view ? Math.max(ENTER.back, ENTER.fog - apart(this.view.eyes, spot) + 4) : ENTER.back;
        this.lunges.set(slot, { kind: 'blocking', t: 0, still: false, from: spot, back });
    };
    /** The one in place `slot` waits crouched at `from` (a ledge), out of the pack, until it drops. */
    perch = (slot: number, from: Vec3Tuple) => void this.lunges.set(slot, { kind: 'perched', t: 0, still: false, from });
    /** It drops off its ledge, in behind you among the rest. */
    drop = (slot: number) => {
        const lunge = this.lunges.get(slot);
        if (lunge?.kind === 'perched') this.lunges.set(slot, { ...lunge, kind: 'dropped', t: 0 });
    };
    /** Whether the one in place `slot` is still waiting on its ledge. */
    perched = (slot: number) => this.lunges.get(slot)?.kind === 'perched';

    /** Struck: thrown back from where it stood in your reach. */
    throw = (slot: number) => {
        if (this.lunges.get(slot)?.kind === 'rush') this.lunges.set(slot, { kind: 'thrown', t: 0, still: false });
    };
    /** It was killed: it hangs where it was hit as it goes. */
    stop = (slot: number) => {
        const lunge = this.lunges.get(slot);
        if (lunge && lunge.kind !== 'thrown' && lunge.kind !== 'sliding') lunge.still = true;
    };
    /** Its fight is over (it had you, or you were gone): it comes back among the rest, out of view; one killed goes where it was hit. */
    land = (slot: number) => {
        const lunge = this.lunges.get(slot);
        if (!lunge || lunge.still || lunge.kind === 'thrown') return;
        this.spawn(slot);
    };
    /** How hard they press now (the chase's leg, 0 to 1). */
    press = (pressure: number) => void (this.pressure = pressure);
    /** On again. */
    loose = () => void (this.mode = 'chasing');

    step = (dt: number) => {
        this.time += dt;
        // later in the chase, quicker
        const quick = quicknessOf(this.pressure);
        for (const [slot, lunge] of this.lunges) {
            // one in your way waits, unseen, until it is out of view and can walk in
            const waiting = lunge.kind === 'blocking' && !this.shown[slot];
            if (!lunge.still && !waiting) lunge.t += dt / quick;
            // down off its ledge: one of the pack again
            if (lunge.kind === 'dropped' && lunge.t >= DROP.seconds) this.lunges.delete(slot);
        }
        if (!this.running) return;
        const now = pressed(this.pressure);
        const near = { chasing: now.near, taking: PACK.on, held: PACK.held }[this.mode];
        const speed = this.mode === 'taking' ? PACK.pounce : now.speed;
        const most = this.length - near;
        // never run backwards to keep their distance
        this.leader = Math.max(this.leader, Math.min(most, this.leader + speed * dt), this.length - PACK.far);
    };

    /** The point `along` the trail, and the way the trail runs there. */
    private at = (along: number) => {
        let i = 1;
        while (i < this.trail.length - 1 && this.trail[i].along < along) i++;
        const [a, b] = [this.trail[i - 1], this.trail[i]];
        const k = Math.max(0, Math.min(1, (along - a.along) / (b.along - a.along || 1)));
        const at = a.at.map((v, j) => v + (b.at[j] - v) * k) as Vec3Tuple;
        const [dx, dz] = [b.at[0] - a.at[0], b.at[2] - a.at[2]];
        const flat = Math.hypot(dx, dz) || 1;
        return { at, facing: [dx / flat, dz / flat] as [number, number] };
    };

    /** Each of them, or nothing for one with nowhere on the trail to be yet. */
    chasers = (): (Chaser | undefined)[] =>
        Array.from({ length: PACK.many }, (_, i) => {
            const along = this.leader - i * PACK.apart;
            if (this.trail.length < 2 || along < 0) return undefined;
            const { at, facing } = this.at(along);
            const side = PACK.aside * (i === 0 ? 0 : i % 2 ? 1 : -1);
            const chaser: Chaser = {
                at: [at[0] - facing[1] * side, at[1], at[2] + facing[0] * side],
                facing,
                walked: along,
                glitch: pressed(this.pressure).torn
            };
            const lunge = this.lunges.get(i);
            const placed =
                lunge?.from && (lunge.kind === 'perched' || lunge.kind === 'dropped')
                    ? this.dropping(chaser, lunge.from, lunge.kind === 'perched' ? 0 : lunge.t)
                    : lunge?.from && lunge.kind === 'blocking'
                      ? this.standing(chaser, lunge.from, lunge.t, lunge.back ?? ENTER.back)
                      : lunge?.kind === 'sliding'
                        ? this.sliding(chaser, lunge.t)
                        : lunge && (lunge.kind === 'pounce' || lunge.kind === 'rush' || lunge.kind === 'thrown')
                          ? this.leaping(chaser, lunge.kind, lunge.t)
                          : chaser;
            // never made in view: one not yet shown waits (moving on) until it is out of it
            if (!this.shown[i]) {
                const { eyes, target } = this.view ?? {};
                const lost = eyes && apart(eyes, placed.at) > ENTER.fog;
                if (eyes && target && !lost && inView(eyes, target, placed.at)) return undefined;
                this.shown[i] = true;
            }
            return placed;
        });

    /**
     * `chaser` coming for you, `t` seconds in: leaping up off the trail and coming down short of
     * your feet; rushing in to stand in your reach; or thrown back from there.
     */
    private leaping = (chaser: Chaser, kind: 'pounce' | 'rush' | 'thrown', t: number): Chaser => {
        const you = this.trail.at(-1)!.at;
        const [dx, dz] = [you[0] - chaser.at[0], you[2] - chaser.at[2]];
        const far = Math.hypot(dx, dz) || 1;
        const [ux, uz] = [dx / far, dz / far];
        const short = kind === 'pounce' ? POUNCE.short : RUSH.reach;
        const reach = Math.max(0, far - short) / far;
        const k = kind === 'pounce' ? leapOf(t) : kind === 'rush' ? Math.min(1, t / RUSH.close) : 1;
        const arc = kind === 'pounce' ? POUNCE.high * 4 * k * (1 - k) : RUSH.lift * k;
        // thrown: back the way it came, up and down again
        const q = kind === 'thrown' ? Math.min(1, t / THROWN.seconds) : 0;
        const back = THROWN.far * (1 - (1 - q) ** 2);
        return {
            at: [
                chaser.at[0] + dx * reach * k - ux * back,
                chaser.at[1] + (you[1] - chaser.at[1]) * k + arc + THROWN.high * 4 * q * (1 - q),
                chaser.at[2] + dz * reach * k - uz * back
            ],
            facing: [ux, uz],
            walked: chaser.walked,
            // it tears at its edges as it comes: seen against the red city
            glitch: Math.max(chaser.glitch, kind === 'thrown' ? 1 : POUNCE.torn)
        };
    };

    /** `chaser` sliding back and forth along the way behind you, `t` seconds in. */
    private sliding = (chaser: Chaser, t: number): Chaser => {
        const you = this.trail.at(-1)!.at;
        const [dx, dz] = [chaser.at[0] - you[0], chaser.at[2] - you[2]];
        const far = Math.hypot(dx, dz) || 1;
        const d = slideDistance(t);
        return {
            at: [you[0] + (dx / far) * d, you[1], you[2] + (dz / far) * d],
            facing: [-dx / far, -dz / far],
            walked: t * PACK.speed,
            glitch: POUNCE.torn
        };
    };

    /** `chaser` walking in from beyond `spot` to stand there facing you, `t` seconds after it set out. */
    private standing = (chaser: Chaser, spot: Vec3Tuple, t: number, distance: number): Chaser => {
        const you = this.trail.at(-1)!.at;
        const [dx, dz] = [you[0] - spot[0], you[2] - spot[2]];
        const far = Math.hypot(dx, dz) || 1;
        const k = Math.min(1, (t * ENTER.speed) / distance);
        const back = distance * (1 - k);
        return {
            at: [spot[0] - (dx / far) * back, spot[1], spot[2] - (dz / far) * back],
            facing: [dx / far, dz / far],
            walked: k < 1 ? t * PACK.speed : 0,
            glitch: POUNCE.torn
        };
    };

    /** `chaser` on its ledge at `from`, or `t` seconds into dropping off it to its place in the pack. */
    private dropping = (chaser: Chaser, from: Vec3Tuple, t: number): Chaser => {
        const k = Math.min(1, t / DROP.seconds);
        const fall = k * k;
        return {
            at: [from[0] + (chaser.at[0] - from[0]) * k, from[1] + (chaser.at[1] - from[1]) * fall, from[2] + (chaser.at[2] - from[2]) * k],
            facing: chaser.facing,
            walked: chaser.walked,
            glitch: Math.max(chaser.glitch, POUNCE.torn)
        };
    };

    /** The one pouncing on you, where it is (nothing: none is). */
    pouncer = (): Vec3Tuple | undefined => {
        const coming = [...this.lunges].find(([, l]) => !l.still && l.kind !== 'thrown' && l.kind !== 'perched');
        return coming && this.chasers()[coming[0]]?.at;
    };

    /** The first of them, for the head to turn to. */
    head = (): Vec3Tuple | undefined => (this.trail.length < 2 ? undefined : this.at(this.leader).at);
}
