/**
 * What a kill and a fight look like in the street: the turned as processes, each kill's windup
 * and drop-out, the deck's shots on the screen, and which of them may be killed. The street
 * tells it what was done (`kill`) and asks how each person is to be drawn (`process`).
 */
import { DISSOLVE } from '#lib/engine/effects/particles/shot-dissolve';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { CrewWho } from '#lib/visit/street/crew/crew';
import type { Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { EYES } from '#lib/visit/street/buildings/stands';
import { digitalAt, KILL, KILL_SECONDS } from '#lib/visit/street/fx/kill';
import type { Pack } from '#lib/visit/street/plunge/pack';
import { isChaser, type Husk } from '#lib/visit/street/town/processes';
import { isHurlSlot } from '#lib/visit/street/ways/hurl';

/** Seconds the deck's shot shows; how far apart the shots of one sweep leave, and the most drawn. */
const BEAM = KILL.release + DISSOLVE.seconds;
const VOLLEY = 0.07;
/** Seconds the glove's pulse shows. */
const PULSE = 1;
const VOLLEY_MOST = 6;
/** How far from your eyes a person of the street may be shot at, locked on, or swept up by `pkill`; the pack after you is always in reach. */
export const REACH = 60;
/** Seconds a person taken by the crew stays gone. */
const CLEARED_FOR = 90;

/** What takes a body the shot has hit, and eats it away in the beam's colour (`Dissolve`). */
type Takes = { begin: (id: number, at: Vec3Tuple, slot: number, who?: CrewWho) => void };

export type FightFxProps = {
    pack: Pack;
    /**
     * With it, a shot or a blow has been winding up by the time it lands (the arm's own windup), so
     * it lands at once; a shot's one hit is taken by the dissolve, not digitised.
     */
    takes?: Takes;
    /** Whether less motion is asked for: nothing flickers. */
    steady: boolean;
};

export class FightFx {
    /** The turned as processes (none: they are only people changed), each by its slot. */
    private husked = new Map<number, Husk>();
    /** Where each of them was last drawn, about its middle. */
    readonly bodies = new Map<number, Vec3Tuple>();
    /** The deck's shots: at what, how long each waits and has left, and which shot it is. */
    private beams: { to: Vec3Tuple; slot: number; wait: number; left: number; id: number; pulse: boolean }[] = [];
    private shots = 0;
    /** Where each was last drawn, and those the deck is still on: the lock holds until the body is gone. */
    private readonly lastAt = new Map<number, Vec3Tuple>();
    private readonly held = new Map<number, { pid: number | undefined; left: number }>();
    /** Shots asked for this frame: a sweep's leave one after another. */
    private volley = 0;
    /** Each kill's age, and the process it was of. */
    private readonly kills = new Map<number, { age: number; pid: number | undefined; taken: boolean }>();
    /** How each was last drawn, and, once the shot has hit it, how it stood then: it is held frozen there while it dissolves. */
    private readonly stood = new Map<number, Stance>();
    private readonly frozen = new Map<number, Stance>();
    /** What is thrown at you now, where it is (by its slot): the deck may lock on it and take it. */
    private readonly thrown = new Map<number, Vec3Tuple>();
    /** People the crew's lasers have taken, each with the seconds left before it may be drawn again (never in a chase this long). */
    private readonly cleared = new Map<number, number>();
    /** Where your eyes were when the targets were last asked for: what is in reach of a kill. */
    private watching: Vec3Tuple | undefined;
    /** What is yet to land: the hit at the end of a windup. */
    private landing: { wait: number; run: () => void }[] = [];

    constructor(private readonly props: FightFxProps) {}

    /** The processes as they are now: a new one in the pack's slot is spawned. */
    husks = (list: readonly Husk[]) => {
        for (const { slot, pid } of list) {
            const was = this.husked.get(slot);
            if (isChaser(slot) && this.husked.size && was?.pid !== pid) this.props.pack.spawn(slot);
        }
        this.husked = new Map(list.map((h) => [h.slot, h]));
    };

    /**
     * A kill, the same for a shot and a blow (`kill.ts`): the arm winds up, the hit lands at the
     * end of `windup` (the beam leaves, or the fist throws it back), and what was hit digitises
     * and drops out over the `after`.
     */
    kill = (slot: number, verb: 'zap' | 'punch', pulse = false) => {
        if (isHurlSlot(slot)) return this.shootThrown(slot);
        const { pack } = this.props;
        const pid = this.husked.get(slot)?.pid;
        // a sweep takes the whole city's processes, but only those in reach are seen to go: no lock, beam or dissolve for the rest
        if (!this.inReach(slot, this.bodies.get(slot))) {
            this.kills.set(slot, { age: KILL.windup + KILL.release, pid, taken: true });
            return pack.stop(slot);
        }
        // the deck stays on it through the whole dissolve
        if (verb === 'zap' && this.props.takes) this.held.set(slot, { pid, left: DISSOLVE.seconds + KILL.release + 0.2 });
        // a volley goes off a little apart, each hit later than the one before
        const lead = !pulse || this.volley === 0;
        const apart = verb === 'zap' && this.volley < VOLLEY_MOST ? this.volley++ * VOLLEY : 0;
        // a shot that charged needs no windup here: it lands at once, and the dissolve takes the body
        const { takes } = this.props;
        const charged = !!takes;
        const dissolves = verb === 'zap' && charged;
        this.kills.set(slot, { age: dissolves ? KILL.windup - apart : -apart, pid, taken: dissolves });
        // frozen where it stands: it dissolves in place, as if caught
        const stood = this.stood.get(slot);
        if (dissolves && stood) this.frozen.set(slot, stood);
        this.landing.push({
            wait: (charged ? (verb === 'zap' ? KILL.release : 0) : KILL.windup) + apart,
            run: () => {
                if (verb === 'punch') return pack.throw(slot);
                pack.stop(slot);
                // (the process may be gone from the list by now: where it was last drawn is where it is taken)
                const to = this.where(slot);
                // one pulse for a sweep, from the glove; a beam for each lone target
                if (to && lead) this.beams.push({ to, slot, wait: 0, left: pulse ? PULSE : BEAM, id: ++this.shots, pulse });
                if (to && dissolves) takes.begin(pid ?? slot, [to[0], to[1] - EYES * 0.7, to[2]], slot);
                if (isChaser(slot)) pack.push();
            }
        });
    };

    /** Whether the process in `slot`, drawn at `at`, is one the deck may be seen on: the pack, or a person in reach of your eyes. */
    private inReach = (slot: number, at: Vec3Tuple | undefined) => {
        if (isChaser(slot)) return true;
        const eye = this.watching;
        return !!at && (!eye || Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]) <= REACH);
    };

    /** Where the thing thrown at you in `slot` is now (none: it is not in the air). */
    throwing = (slot: number, at: Vec3Tuple | undefined) => {
        if (!at) return void this.thrown.delete(slot);
        this.thrown.set(slot, at);
        this.lastAt.set(slot, at);
    };

    /** A thing thrown, shot out of the air: the beam goes to it and the dissolve takes it where it is (no person, no pack). */
    private shootThrown = (slot: number) => {
        if (this.props.takes) this.held.set(slot, { pid: 0, left: DISSOLVE.seconds + KILL.release + 0.2 });
        this.landing.push({
            wait: this.props.takes ? KILL.release : KILL.windup,
            run: () => {
                const to = this.where(slot);
                if (!to) return;
                this.beams.push({ to, slot, wait: 0, left: BEAM, id: ++this.shots, pulse: false });
                this.props.takes?.begin(slot, to, slot);
            }
        });
    };

    /** A person of the street (turned or not) taken by a laser of `who` of the crew: it dissolves where it stands, in their colour, and is not drawn again. */
    clear = (slot: number, who?: CrewWho) => {
        const at = this.bodies.get(slot);
        if (!at || isChaser(slot) || isHurlSlot(slot) || this.cleared.has(slot)) return;
        this.cleared.set(slot, CLEARED_FOR);
        this.props.takes?.begin(slot, [at[0], at[1] - EYES * 0.7, at[2]], slot, who);
    };

    /** Those of the street the crew may take (owner, 2026-12-27: it is the turned people ahead that they must be seen shooting; in the chase the crowd is all turned): never the pack after you, nor a thing thrown, nor one already taken. */
    clearable = (): { slot: number; at: Vec3Tuple }[] =>
        [...this.bodies].filter(([slot]) => !isChaser(slot) && !isHurlSlot(slot) && !this.cleared.has(slot)).map(([slot, at]) => ({ slot, at }));

    /** The deck's shots while they last: where each lands, and which it is (for the visor). */
    shot = (): { at: Vec3Tuple; id: number; pulse: boolean }[] => this.beams.filter((b) => b.wait <= 0).map((b) => ({ at: b.to, id: b.id, pulse: b.pulse }));

    /** Whether `slot` is a process (an enemy), not a person about their business. */
    isHusk = (slot: number) => this.husked.has(slot);

    /** Whether the deck still holds on `slot` while its body goes (on the world's clock). */
    holds = (slot: number) => this.held.has(slot);

    /** Where the process in `slot` is now, or was a moment ago if it has just been taken. */
    where = (slot: number): Vec3Tuple | undefined => this.bodies.get(slot) ?? this.thrown.get(slot) ?? this.lastAt.get(slot);

    /** What the deck is on: those that may be killed, and those it has hit that are still dissolving. */
    locked = (eye: Vec3Tuple): { pid: number; slot: number; at: Vec3Tuple }[] => {
        const live = this.targets(eye);
        const gone = [...this.held].flatMap(([slot, { pid }]) => {
            const at = this.lastAt.get(slot);
            return at && pid !== undefined && !live.some((t) => t.slot === slot) ? [{ pid, slot, at }] : [];
        });
        const thrown = [...this.thrown].filter(([slot]) => !this.held.has(slot)).map(([slot, at]) => ({ pid: 0, slot, at }));
        return [...live, ...thrown, ...gone];
    };

    /** Those that may be killed, each where it is drawn and in reach: the nearest first, the pack before the rest. */
    targets = (eye: Vec3Tuple): { pid: number; slot: number; at: Vec3Tuple }[] => {
        this.watching = eye;
        const far = ([x, y, z]: Vec3Tuple) => Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
        return [...this.husked.values()]
            .flatMap((h) => {
                const at = this.bodies.get(h.slot);
                return h.state === 'running' && at && this.inReach(h.slot, at) ? [{ pid: h.pid, slot: h.slot, at }] : [];
            })
            .sort((a, b) => Number(isChaser(b.slot)) - Number(isChaser(a.slot)) || far(a.at) - far(b.at));
    };

    /** A person's stance as its process has it: gone while dead, torn as it comes and goes. */
    process = (drawn: Stance, slot: number): Stance => {
        if (this.cleared.has(slot)) {
            this.bodies.delete(slot);
            return { ...drawn, hidden: true };
        }
        const husk = this.husked.get(slot);
        const frozen = husk && this.frozen.get(slot);
        const stance = frozen ? { ...frozen, hidden: drawn.hidden } : drawn;
        if (!frozen && !drawn.hidden) this.stood.set(slot, drawn);
        const gone = this.husked.size > 0 && !husk;
        const hidden = stance.hidden || gone;
        if (hidden) this.bodies.delete(slot);
        else {
            const at: Vec3Tuple = [stance.at[0], stance.at[1] + EYES * 0.7, stance.at[2]];
            this.bodies.set(slot, at);
            this.lastAt.set(slot, at);
        }
        const kill = this.kills.get(slot);
        if (kill && (!husk || husk.pid !== kill.pid || kill.age > KILL_SECONDS)) this.kills.delete(slot);
        if (!this.kills.has(slot)) this.frozen.delete(slot);
        if (!husk || husk.state === 'running') return { ...stance, hidden };
        // hit: whole through the windup and the release, then digitised and dropped out of the picture
        const age = kill?.age ?? KILL_SECONDS;
        if (age < KILL.windup + KILL.release) return { ...stance, hidden };
        // the dissolve has it now
        if (kill?.taken) return { ...stance, hidden: true };
        const digital = this.props.steady ? 1 : digitalAt(age);
        return { ...stance, hidden: hidden || digital >= 1, digital, glitch: 1 };
    };

    /** A frame passes: kills age, hits land, shots wear off. */
    step = (dt: number) => {
        this.volley = 0;
        for (const [slot, left] of this.cleared)
            if (left - dt <= 0) this.cleared.delete(slot);
            else this.cleared.set(slot, left - dt);
        for (const [slot, hold] of this.held) if ((hold.left -= dt) <= 0) this.held.delete(slot);
        for (const kill of this.kills.values()) kill.age += dt;
        for (const hit of this.landing) if ((hit.wait -= dt) <= 0) hit.run();
        this.landing = this.landing.filter((hit) => hit.wait > 0);
        for (const beam of this.beams) {
            if (beam.wait > 0) beam.wait -= dt;
            else beam.left -= dt;
            // a lone beam stays on its target as it is carried, till the body is gone
            const now = beam.pulse ? undefined : this.where(beam.slot);
            if (now) beam.to = now;
        }
        this.beams = this.beams.filter((b) => b.left > 0);
    };
}
