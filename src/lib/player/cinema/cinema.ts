import { AimMachine } from './brace';
import { REST, type CinemaInput, type Pose, type Playing } from './beat';
import { DuckMachine, SlideMachine, VaultMachine } from './dodges';
import { MouthGlanceMachine } from './look';

/** The moves of the chase that are cinematics: three dodges, the shot and the look back as the eyes live them. */
export const CINEMA_MOVES = ['slide', 'vault', 'duck', 'aim', 'look'] as const;
export type CinemaMove = (typeof CINEMA_MOVES)[number];
/** The dodges, which move the hands as well as the eyes. */
export type DodgeMove = Exclude<CinemaMove, 'aim' | 'look'>;

/** What each machine is to whoever plays it. */
type Playable = { start: () => void; stop: () => void; send: (event: CinemaInput) => unknown; readonly state: string };

/**
 * A move of the chase played as a cinematic: one machine for each move, its beats the states of it
 * (`dodges.ts`, `aim.ts`). The feet read the eyes of it, the arms the hands.
 */
export class Cinema {
    private readonly playing: Playing = { seconds: 1, pose: REST };
    private readonly machines: Readonly<Record<CinemaMove, Playable>> = {
        slide: new SlideMachine({ playing: this.playing }),
        vault: new VaultMachine({ playing: this.playing }),
        duck: new DuckMachine({ playing: this.playing }),
        aim: new AimMachine({ playing: this.playing }),
        look: new MouthGlanceMachine({ playing: this.playing })
    };
    private on: CinemaMove | undefined;

    /** The move under way, if any. */
    get move() {
        return this.on;
    }

    /** The beat it is in (`idle`: none). */
    get beat() {
        return this.on ? this.machines[this.on].state : 'idle';
    }

    /** The machine of a move: for the admin map and tests. */
    machine = (move: CinemaMove) => this.machines[move];

    /** Begin a move that takes `seconds`, whatever was under way. */
    play = (move: CinemaMove, seconds: number) => {
        this.clear();
        this.machines[move].start();
        this.machines[move].send({ type: 'play', seconds });
        this.on = move;
    };

    clear = () => {
        if (this.on) this.machines[this.on].stop();
        this.on = undefined;
        this.playing.pose = REST;
    };

    /** Time passes: the eyes and hands now (rest while nothing plays), and whether the hands are the move's. */
    step = (dt: number): Pose & { hands: boolean } => {
        const on = this.on;
        if (!on) return { ...REST, hands: false };
        const machine = this.machines[on];
        machine.send({ type: 'tick', dt });
        if (machine.state === 'idle') {
            this.clear();
            return { ...REST, hands: false };
        }
        return { ...this.playing.pose, hands: on !== 'aim' && on !== 'look' };
    };
}
