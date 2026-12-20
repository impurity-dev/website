/**
 * What a kill and a fight look like in the street: the turned as processes, each kill's windup
 * and drop-out, the deck's shots on the screen, and which of them may be killed. The street
 * tells it what was done (`kill`) and asks how each person is to be drawn (`process`).
 */
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Stance } from '#lib/engine/voxels/figures/jointed-figures';
import { EYES } from '#lib/visit/street/buildings/stands';
import { digitalAt, KILL, KILL_SECONDS } from '#lib/visit/street/fx/kill';
import type { Pack } from '#lib/visit/street/plunge/pack';
import { isChaser, type Husk } from '#lib/visit/street/town/processes';

/** Seconds the deck's shot shows; how far apart the shots of one sweep leave, and the most drawn. */
const BEAM = 0.5;
const VOLLEY = 0.07;
const VOLLEY_MOST = 6;

export type FightFxProps = {
    pack: Pack;
    /** Whether less motion is asked for: nothing flickers. */
    steady: boolean;
};

export class FightFx {
    /** The turned as processes (none: they are only people changed), each by its slot. */
    private husked = new Map<number, Husk>();
    /** Where each of them was last drawn, about its middle. */
    readonly bodies = new Map<number, Vec3Tuple>();
    /** The deck's shots: at what, how long each waits and has left, and which shot it is. */
    private beams: { to: Vec3Tuple; wait: number; left: number; id: number }[] = [];
    private shots = 0;
    /** Shots asked for this frame: a sweep's leave one after another. */
    private volley = 0;
    /** Each kill's age, and the process it was of. */
    private readonly kills = new Map<number, { age: number; pid: number | undefined }>();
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
    kill = (slot: number, verb: 'zap' | 'punch') => {
        const { pack } = this.props;
        const pid = this.husked.get(slot)?.pid;
        // a volley goes off a little apart, each hit later than the one before
        const apart = verb === 'zap' && this.volley < VOLLEY_MOST ? this.volley++ * VOLLEY : 0;
        this.kills.set(slot, { age: -apart, pid });
        this.landing.push({
            wait: KILL.windup + apart,
            run: () => {
                if (verb === 'punch') return pack.throw(slot);
                pack.stop(slot);
                const to = this.bodies.get(slot);
                if (to) this.beams.push({ to, wait: 0, left: BEAM, id: ++this.shots });
                if (isChaser(slot)) pack.push();
            }
        });
    };

    /** The deck's shots while they last: where each lands, and which it is (for the visor). */
    shot = (): { at: Vec3Tuple; id: number }[] => this.beams.filter((b) => b.wait <= 0).map((b) => ({ at: b.to, id: b.id }));

    /** Those that may be killed, each where it is drawn: the nearest first, the pack before the rest. */
    targets = (eye: Vec3Tuple): { pid: number; slot: number; at: Vec3Tuple }[] => {
        const far = ([x, y, z]: Vec3Tuple) => Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
        return [...this.husked.values()]
            .flatMap((h) => {
                const at = this.bodies.get(h.slot);
                return h.state === 'running' && at ? [{ pid: h.pid, slot: h.slot, at }] : [];
            })
            .sort((a, b) => Number(isChaser(b.slot)) - Number(isChaser(a.slot)) || far(a.at) - far(b.at));
    };

    /** A person's stance as its process has it: gone while dead, torn as it comes and goes. */
    process = (stance: Stance, slot: number): Stance => {
        const husk = this.husked.get(slot);
        const gone = this.husked.size > 0 && !husk;
        const hidden = stance.hidden || gone;
        if (hidden) this.bodies.delete(slot);
        else this.bodies.set(slot, [stance.at[0], stance.at[1] + EYES * 0.7, stance.at[2]]);
        const kill = this.kills.get(slot);
        if (kill && (!husk || husk.pid !== kill.pid || kill.age > KILL_SECONDS)) this.kills.delete(slot);
        if (!husk || husk.state === 'running') return { ...stance, hidden };
        // hit: whole through the windup and the release, then digitised and dropped out of the picture
        const age = kill?.age ?? KILL_SECONDS;
        if (age < KILL.windup + KILL.release) return { ...stance, hidden };
        const digital = this.props.steady ? 1 : digitalAt(age);
        return { ...stance, hidden: hidden || digital >= 1, digital, glitch: 1 };
    };

    /** A frame passes: kills age, hits land, shots wear off. */
    step = (dt: number) => {
        this.volley = 0;
        for (const kill of this.kills.values()) kill.age += dt;
        for (const hit of this.landing) if ((hit.wait -= dt) <= 0) hit.run();
        this.landing = this.landing.filter((hit) => hit.wait > 0);
        for (const beam of this.beams)
            if (beam.wait > 0) beam.wait -= dt;
            else beam.left -= dt;
        this.beams = this.beams.filter((b) => b.left > 0);
    };
}
