/**
 * The tentacle people on your heels. They go where you went: your own steps are kept as a trail
 * and they follow it, so every way you take is a way they can, with nothing to walk into. Pure:
 * where you stand in, where each of them is out.
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import { inView } from '#lib/engine/cameras/head';
import { CLIMB, ENCOUNTER, ENTER, PACK, pressed, quicknessOf } from './encounters';
import { keepApart } from '#lib/visit/street/entity/spacing';
import { Block, Climb, Perch, Pounce, Ride, Rush, type Chaser, type Lunge, type Runner } from './lunges';

export { CHARGE, ENCOUNTER, ENTER, PACK, POUNCE, POUNCE_SECONDS, quicknessOf, RUSH, CLIMB, TIGHTER, THROWN, DROP, leapOf, pressed } from './encounters';
export type { Chaser } from './lunges';

/** A step is kept once this far from the last; further than `LEAP` at once, you were put there. */
const STEP = 0.8;
const LEAP = 15;

const apart = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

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
     * Those coming for you by name, not as the pack: each is its own object (`lunges.ts`) that knows how it moves, how long it
     * waits, and what a blow or a kill does to it.
     */
    private lunges = new Map<number, Lunge>();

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
    push = () => void (this.owed = PACK.knock);
    /** How much of the knock is still to be given: they fall back over `PACK.knocked` seconds, never in one frame (owner, 2026-12-28: a kill glitched the movement). */
    private owed = 0;
    /** The one in place `i` is another now: it comes into being out of view, back on the trail. */
    spawn = (i: number) => {
        this.shown[i] = false;
        this.lunges.delete(i);
    };
    /** Where the head is and looks now. */
    watch = (eyes: Vec3Tuple, target: Vec3Tuple) => void (this.view = { eyes, target });
    /** The one in place `slot` pounces on you. */
    pounce = (slot: number, out?: number) => void this.lunges.set(slot, new Pounce({ out }));
    /** The one in place `slot` climbs the wrecked car up to you, from behind and below. */
    climb = (slot: number) => void this.lunges.set(slot, new Climb({ out: -CLIMB.from }));
    /** The one in place `slot` rushes in, inside your reach. */
    rush = (slot: number, out?: number) => void this.lunges.set(slot, new Rush({ out }));
    /** The one in place `slot` is ahead of you, standing at `spot` in your way. */
    block = (slot: number, spot: Vec3Tuple) => {
        const back = this.view ? Math.max(ENTER.back, ENTER.fog - apart(this.view.eyes, spot) + 4) : ENTER.back;
        this.lunges.set(slot, new Block({ spot, back }));
    };
    /** The one in place `slot` rides the wrecked car, at `at` (told each frame), until it is let go (`land`). */
    ride = (slot: number, at: Vec3Tuple) => {
        const lunge = this.lunges.get(slot);
        if (lunge instanceof Ride) lunge.at = at;
        else this.lunges.set(slot, new Ride({ at }));
    };
    /** The one in place `slot` stands in the aisle `ahead` of you, in your way (nothing: nowhere been yet). */
    stand = (slot: number, ahead: number) => {
        const runner = this.runner();
        if (!runner) return;
        const { you, ahead: way } = runner;
        this.block(slot, [you[0] + way[0] * ahead, you[1], you[2] + way[1] * ahead]);
    };
    /** The one in place `slot` waits crouched at `from` (a ledge), out of the pack, until it drops. */
    perch = (slot: number, from: Vec3Tuple) => void this.lunges.set(slot, new Perch({ from }));
    /** It drops off its ledge, in behind you among the rest. */
    drop = (slot: number) => this.become(slot, this.lunges.get(slot)?.released());
    /** Whether the one in place `slot` is still waiting on its ledge. */
    perched = (slot: number) => this.lunges.get(slot)?.perched === true;

    /** Struck: thrown back from where it stood in your reach. */
    throw = (slot: number) => this.become(slot, this.lunges.get(slot)?.struck());
    /** It was killed: it hangs where it was hit as it goes. */
    stop = (slot: number) => {
        const lunge = this.lunges.get(slot);
        if (!lunge?.stops || lunge.still) return;
        // where it is in the world as it is hit, and there it hangs (not where it would be as you run on)
        lunge.frozen = this.placed(slot, this.runner());
        lunge.still = true;
    };
    /** Its fight is over (it had you, or you were gone): it comes back among the rest, out of view; one killed goes where it was hit. */
    land = (slot: number) => {
        const lunge = this.lunges.get(slot);
        if (!lunge || lunge.still || !lunge.lands) return;
        this.spawn(slot);
    };
    /** One lunge becomes another (none: it stays as it is). */
    private become = (slot: number, next: Lunge | undefined) => void (next && this.lunges.set(slot, next));
    /** How hard they press now (the chase's leg, 0 to 1). */
    press = (pressure: number) => void (this.pressure = pressure);
    /** On again. */
    loose = () => void (this.mode = 'chasing');

    step = (dt: number) => {
        this.time += dt;
        const given = Math.min(this.owed, (PACK.knock * dt) / PACK.knocked);
        this.owed -= given;
        if (given > 0) this.leader = Math.max(this.length - PACK.far, this.leader - given);
        // later in the chase, quicker
        const quick = quicknessOf(this.pressure);
        for (const [slot, lunge] of this.lunges) {
            lunge.step(dt / quick, this.shown[slot] === true);
            if (lunge.done) this.lunges.delete(slot);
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
    chasers = (): (Chaser | undefined)[] => {
        const runner = this.runner();
        const placed = Array.from({ length: PACK.many }, (_, i) => this.placed(i, runner));
        // none stands in another (a fight's is held where it is; the rest of the pack gives way)
        const spaced = keepApart(
            placed.map((c, i) => c && { at: c.at, held: this.lunges.has(i) }),
            PACK.body
        );
        return placed.map((chaser, i) => {
            if (!chaser) return undefined;
            if (!chaser.carried) chaser.at = this.kept(spaced[i]!.at);
            // never made in view: one not yet shown waits (moving on) until it is out of it
            if (!this.shown[i]) {
                const { eyes, target } = this.view ?? {};
                const lost = eyes && apart(eyes, chaser.at) > ENTER.fog;
                if (eyes && target && !lost && inView(eyes, target, chaser.at)) return undefined;
                this.shown[i] = true;
            }
            return chaser;
        });
    };

    /** The one in place `i`: in the pack on the trail, or as its fight places it (nothing: nowhere on the trail to be yet). */
    private placed = (i: number, runner: Runner | undefined): Chaser | undefined => {
        // the first few run close behind; the rest hang back beyond `crowd`, spread out
        const close = i < PACK.few;
        const along = close ? this.leader - i * PACK.apart : Math.min(this.leader - i * PACK.apart, this.length - PACK.crowd - (i - PACK.few) * PACK.apart);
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
        if (lunge?.frozen) return { ...lunge.frozen, at: [...lunge.frozen.at] };
        const placed = lunge && runner ? lunge.place(chaser, runner) : chaser;
        if (!placed.carried) placed.at = this.kept(placed.at);
        return placed;
    };

    /** What each lunge is told of you: your feet, and the way you run (none: nowhere been yet). */
    private runner = (): Runner | undefined => (this.trail.length < 2 ? undefined : { you: this.trail.at(-1)!.at, ahead: this.at(this.length).facing });

    /** `at` pushed out to `ENCOUNTER.clear` from your feet, along the line from you, unless they have you. */
    private kept = (at: Vec3Tuple): Vec3Tuple => {
        const you = this.trail.at(-1)?.at;
        if (!you || this.mode === 'taking') return at;
        const [dx, dz] = [at[0] - you[0], at[2] - you[2]];
        const far = Math.hypot(dx, dz);
        if (far >= ENCOUNTER.clear) return at;
        // straight behind you, if it is exactly on you
        const [ux, uz] = far > 1e-6 ? [dx / far, dz / far] : this.at(Math.max(0, this.length - 1)).facing.map((v) => -v);
        return [you[0] + ux * ENCOUNTER.clear, at[1], you[2] + uz * ENCOUNTER.clear];
    };

    /** The one pouncing on you, where it is (nothing: none is). */
    pouncer = (): Vec3Tuple | undefined => {
        const coming = [...this.lunges].find(([, l]) => !l.still && l.attacks);
        return coming && this.chasers()[coming[0]]?.at;
    };

    /** The first of them, for the head to turn to. */
    head = (): Vec3Tuple | undefined => (this.trail.length < 2 ? undefined : this.at(this.leader).at);
}
