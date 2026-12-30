/**
 * What the city has made of its people, as processes: each turned figure is a `husk` with a PID.
 * Kill one and it glitches apart; a while later another is spawned in its place, under a new PID.
 * The pack on your heels starts small and keeps growing. Pure and seeded: which figure each slot
 * is, and where it stands, is the street's business.
 */
import { KILL_SECONDS } from '#lib/visit/street/fx/kill';
import { State, StateMachine } from '#lib/core/machine/state-machine';
import { rng } from '#lib/core/data/rng';
import { PACK } from '#lib/visit/street/plunge/pack';
import { PEOPLE } from '#lib/visit/street/folk/people';

/** The slots, in order: the pack behind you, the people walking, those who stayed put. */
export const HUSKS = {
    name: 'husk',
    first: 400,
    chasers: PACK.many,
    walkers: 38,
    regulars: PEOPLE.length,
    /** How many of the pack are there at once, and how often one more joins. */
    opening: 3,
    every: 2.5,
    /** Seconds one takes to glitch apart, and to glitch into being; and until the next comes. */
    dying: KILL_SECONDS,
    forming: 0.8,
    again: [3, 6],
    /** `sudo pkill` needs this long before it will do it again (the grant re-authenticates). */
    cooldown: 10
} as const;

type HuskState = 'dead' | 'spawning' | 'running' | 'dying';

/** A husk as it is now (no PID while dead). */
export type Husk = { slot: number; pid: number; state: HuskState };

export const isChaser = (slot: number) => slot < HUSKS.chasers;

type Slot = { machine: HuskMachine; pid: number; left: number };

type HuskLifeStateProps = { to: readonly HuskState[] };

/** One husk's life, and where it may go from each part of it. */
class HuskLifeState extends State<HuskState> {
    constructor(private readonly props: HuskLifeStateProps) {
        super();
    }

    get to(): readonly HuskState[] {
        return this.props.to;
    }
}

type HuskMachineProps = { index: number };

/** A husk: dead, spawning, running, dying. */
class HuskMachine extends StateMachine<HuskState> {
    constructor(props: HuskMachineProps) {
        super({
            id: `husk.${props.index}`,
            initial: 'dead',
            states: {
                dead: new HuskLifeState({ to: ['spawning'] }),
                spawning: new HuskLifeState({ to: ['running'] }),
                running: new HuskLifeState({ to: ['dying'] }),
                dying: new HuskLifeState({ to: ['dead'] })
            }
        });
    }
}

export class Processes {
    private slots: Slot[] = [];
    private random = rng(1);
    private next: number = HUSKS.first;
    private recharge = 0;

    /** Seconds until `pkill` (sudo's grant) will act again: 0 when it will. */
    get cooling() {
        return this.recharge;
    }

    /** Whether there are any: the city has turned its people, and has not been left behind. */
    get active() {
        return this.slots.length > 0;
    }

    start = () => {
        this.stop();
        this.random = rng(HUSKS.first);
        const many = HUSKS.chasers + HUSKS.walkers + HUSKS.regulars;
        this.slots = Array.from({ length: many }, (_, i) => {
            const machine = new HuskMachine({ index: i });
            // the rest of the pack comes one at a time
            const late = isChaser(i) && i >= HUSKS.opening;
            const slot: Slot = {
                machine,
                pid: 0,
                left: late ? (i - HUSKS.opening + 1) * HUSKS.every : 0
            };
            machine.startAt(late ? 'dead' : 'running');
            if (!late) slot.pid = this.next++;
            return slot;
        });
    };

    stop = () => {
        for (const { machine } of this.slots) machine.stop();
        this.slots = [];
        this.next = HUSKS.first;
        this.recharge = 0;
    };

    /**
     * Time passes: `dt` on the world's clock (which may be slowed), `real` on the wall's, which the
     * grant's re-authentication keeps, as sudo's timestamp does. True if any is now in another state.
     */
    step = (dt: number, real = dt): boolean => {
        this.recharge = Math.max(0, this.recharge - real);
        let changed = false;
        for (const slot of this.slots) {
            const { machine } = slot;
            if (machine.is('running') || (slot.left -= dt) > 0) continue;
            changed = true;
            if (machine.is('dead')) {
                slot.pid = this.next++;
                slot.left = HUSKS.forming;
                machine.go('spawning');
            } else if (machine.is('spawning')) machine.go('running');
            else {
                const [soon, late] = HUSKS.again;
                slot.left = soon + this.random() * (late - soon);
                machine.go('dead');
            }
        }
        return changed;
    };

    /** Every one that is there (dying ones too). */
    list = (): Husk[] => this.slots.flatMap(({ machine, pid }, slot) => (machine.is('dead') ? [] : [{ slot, pid, state: machine.state }]));

    /** Those of the pack that can still catch you. */
    chasing = () => this.list().filter((h) => isChaser(h.slot) && h.state !== 'dying').length;

    /** Kill one. Its slot, or nothing if there is no such process to kill. */
    kill = (pid: number): number | undefined => {
        const i = this.slots.findIndex((s) => s.pid === pid && s.machine.is('running', 'spawning'));
        if (i < 0) return undefined;
        const slot = this.slots[i];
        // one still forming is finished first, so every move is one the machine knows
        if (slot.machine.is('spawning')) slot.machine.go('running');
        slot.left = HUSKS.dying;
        slot.machine.go('dying');
        return i;
    };

    /** `pkill` (or `killall`): every one of them at once, unless it has only just been used. */
    killAll = (): number[] | undefined => {
        if (this.recharge > 0) return undefined;
        this.recharge = HUSKS.cooldown;
        return this.list().flatMap((h) => this.kill(h.pid) ?? []);
    };
}
