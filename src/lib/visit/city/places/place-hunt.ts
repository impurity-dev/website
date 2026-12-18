/**
 * The Watcher in a place: two machines (`core/state-machine.ts`), pure and driven by what you do there.
 *
 * - `PlaceHunt`: `quiet → sensed → hunting → cornered`. Listing things (`ls`, a ping) is sensed;
 *   a read (`cat`) while it is sensed is hunted; `hide` goes back to sensed; the last place of the
 *   room (the Archive's sealed core) is cornered, and there the fight begins. Left alone, it
 *   quiets again. Nothing locks: every phase takes every command.
 * - `PlaceFight`: three moves, each a word you type as the eye turns (`cat` parries its beam, `cd`
 *   grounds a tendril, `ls` seals the core). A wrong word or a missed turn is a strike; three
 *   strikes lose it, which costs signal and a landmark, never the place. Winning gives no reward.
 */
import { StateMachine } from '#lib/core/state-machine';

export type Phase = 'quiet' | 'sensed' | 'hunting' | 'cornered';
type PlaceHuntEvent = { type: 'listed' } | { type: 'read' } | { type: 'hid' } | { type: 'cornered' } | { type: 'tick'; dt: number } | { type: 'over' } | { type: 'left' };

/** Seconds until a sensed or hunting Watcher loses you, and the lull it gives you after a fight. */
export const HUNT = { lull: 25, calm: 12 } as const;

export class PlaceHunt {
    private idle = 0;
    private readonly machine = new StateMachine<Phase, PlaceHuntEvent>({
        id: 'hunt',
        initial: 'quiet',
        states: {
            quiet: {
                to: ['sensed'],
                enter: () => (this.idle = 0),
                on: { listed: () => 'sensed' }
            },
            sensed: {
                to: ['quiet', 'hunting', 'cornered'],
                enter: () => (this.idle = 0),
                on: {
                    read: () => 'hunting',
                    cornered: () => 'cornered',
                    listed: () => void (this.idle = 0),
                    tick: ({ dt }) => ((this.idle += dt) >= HUNT.lull ? 'quiet' : undefined),
                    left: () => 'quiet'
                }
            },
            hunting: {
                to: ['sensed', 'quiet', 'cornered'],
                enter: () => (this.idle = 0),
                on: {
                    hid: () => 'sensed',
                    cornered: () => 'cornered',
                    tick: ({ dt }) => ((this.idle += dt) >= HUNT.lull * 2 ? 'sensed' : undefined),
                    left: () => 'quiet'
                }
            },
            cornered: {
                to: ['sensed', 'quiet'],
                on: { over: () => 'sensed', left: () => 'quiet' }
            }
        }
    });

    constructor() {
        this.machine.start();
    }

    get phase(): Phase {
        return this.machine.state;
    }
    listed = () => this.machine.send({ type: 'listed' });
    read = () => this.machine.send({ type: 'read' });
    hid = () => this.machine.send({ type: 'hid' });
    cornered = () => this.machine.send({ type: 'cornered' });
    over = () => this.machine.send({ type: 'over' });
    left = () => this.machine.send({ type: 'left' });
    tick = (dt: number) => this.machine.send({ type: 'tick', dt });
    dispose = () => this.machine.stop();
}

/** The words of the fight, in order: what each is for, and the command that does it. */
export const MOVES = [
    { id: 'parry', word: 'cat' },
    { id: 'ground', word: 'cd' },
    { id: 'seal', word: 'ls' }
] as const;
export type Word = (typeof MOVES)[number]['word'];

/** Seconds the eye gives to each move, strikes that lose it, and what losing costs. */
export const FIGHT = { window: 6, strikes: 3, loss: { signal: 20, landmarks: 1 } } as const;

export type PlaceFightState = 'idle' | 'parry' | 'ground' | 'seal' | 'won' | 'lost';
type PlaceFightEvent = { type: 'begin' } | { type: 'reset' } | { type: 'typed'; word: string } | { type: 'tick'; dt: number };

export class PlaceFight {
    /** Strikes taken, and seconds left on this move. */
    strikes = 0;
    left: number = FIGHT.window;
    private readonly machine: StateMachine<PlaceFightState, PlaceFightEvent>;

    constructor() {
        const strike = (to: PlaceFightState): PlaceFightState => {
            this.left = FIGHT.window;
            return ++this.strikes >= FIGHT.strikes ? 'lost' : to;
        };
        const move = (id: 'parry' | 'ground' | 'seal', word: Word, next: PlaceFightState) => ({
            to: ['parry', 'ground', 'seal', 'won', 'lost'] as PlaceFightState[],
            enter: () => (this.left = FIGHT.window),
            on: {
                typed: ({ word: typed }: { word: string }) => (typed === word ? next : strike(id)),
                tick: ({ dt }: { dt: number }) => ((this.left -= dt) <= 0 ? strike(id) : undefined)
            }
        });
        this.machine = new StateMachine<PlaceFightState, PlaceFightEvent>({
            id: 'fight',
            initial: 'idle',
            states: {
                idle: { to: ['parry'], on: { begin: () => 'parry' } },
                parry: move('parry', 'cat', 'ground'),
                ground: move('ground', 'cd', 'seal'),
                seal: move('seal', 'ls', 'won'),
                won: { to: ['idle'], on: { reset: () => 'idle' } },
                lost: { to: ['idle'], on: { reset: () => 'idle' } }
            }
        });
        this.machine.start();
    }

    get state(): PlaceFightState {
        return this.machine.state;
    }
    /** Whether a move is waiting for a word. */
    get live() {
        return ['parry', 'ground', 'seal'].includes(this.state);
    }
    begin = () => this.machine.send({ type: 'begin' });
    typed = (word: string) => this.machine.send({ type: 'typed', word });
    tick = (dt: number) => this.machine.send({ type: 'tick', dt });
    /** Back to the start once it is over, for the next time. */
    reset = () => {
        this.machine.send({ type: 'reset' });
        this.strikes = 0;
        this.left = FIGHT.window;
    };
    dispose = () => this.machine.stop();
}
