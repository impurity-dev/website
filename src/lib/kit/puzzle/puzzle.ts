/**
 * A puzzle is a list of steps, each saying what the world must look like next, not which keys
 * to type, so any correct way works (the hub's chapters, the arcade's lessons). The puzzle's own machine rests at the first step the world
 * has not reached, and ends `solved`. It owns a hint ladder: the crew says what is wrong, `hint`
 * says a little more each time, and the last rung names the command.
 */
import { State, StateMachine, statesOf, type Handlers } from '#lib/core/machine/state-machine';
import { Tally } from '#lib/core/data/tally';

/** A step of a puzzle about a world of `W`. */
export type Step<W> = {
    id: string;
    /** Whether the world has reached what this step wants. */
    done: (world: W) => boolean;
    /** What the crew says when this step becomes the one in hand. */
    say: string;
    /** From the vaguest to the plainest. */
    hints: readonly string[];
};

export type PuzzleSpec<W> = { id: string; title: string; steps: readonly Step<W>[] };

type Input = { type: 'check' } | { type: 'solve' };

export type PuzzleProps<W> = {
    spec: PuzzleSpec<W>;
    world: W;
};

/** What a step asks of the puzzle: the first step the world has not done. */
type PuzzleBody = { firstUndone(): string };

type PuzzleStepStateProps = { id: string; ids: readonly string[]; body: PuzzleBody };

/** One step of the puzzle (or `solved`): it follows the world, and solved is for good. */
class PuzzleStepState extends State<string, Input> {
    readonly to: readonly string[];
    override on: Handlers<string, Input>;

    constructor(props: PuzzleStepStateProps) {
        super();
        const { id, ids, body } = props;
        this.to = ids.filter((other) => other !== id);
        this.on = {
            // a step may be reached and then undone (unmounting): the puzzle follows the world,
            // except that solved is for good
            check: () => (id === 'solved' ? undefined : body.firstUndone() === id ? undefined : body.firstUndone()),
            solve: () => 'solved'
        };
    }
}

type PuzzleMachineProps = { ids: string[]; body: PuzzleBody };

/** How far the puzzle has come. */
class PuzzleMachine extends StateMachine<string, Input> {
    constructor(props: PuzzleMachineProps) {
        const { ids, body } = props;
        super({ id: 'puzzle', initial: ids[0], states: statesOf(ids, (id) => new PuzzleStepState({ id, ids, body })) });
    }
}

/** A puzzle about a world of `W`: its machine, its hint ladder, and who is told of its steps. */
export class Puzzle<W> {
    readonly machine: StateMachine<string, Input>;
    /** How far up its hint ladder each step has been asked. */
    private readonly rungs = new Tally();
    private readonly listeners = new Set<(step: string) => void>();

    readonly spec: PuzzleSpec<W>;
    private readonly world: W;

    constructor(props: PuzzleProps<W>) {
        const { spec, world } = props;
        this.spec = spec;
        this.world = world;
        const ids = [...spec.steps.map((s) => s.id), 'solved'];
        this.machine = new PuzzleMachine({ ids, body: { firstUndone: () => this.firstUndone() } });
        this.machine.onChange((c) => this.listeners.forEach((f) => f(c.to)));
    }

    get step() {
        return this.machine.state;
    }

    get solved() {
        return this.machine.state === 'solved';
    }

    start = () => {
        this.machine.start();
        this.machine.send({ type: 'check' });
    };

    stop = () => this.machine.stop();

    /** Where the puzzle is, for the machine that holds it. */
    path = () => this.machine.path();

    /** The world changed: see how far it has come. */
    check = () => void this.machine.send({ type: 'check' });

    /** Leave the puzzle solved (skip, ghost). */
    solve = () => void this.machine.send({ type: 'solve' });

    /** What the crew has to say about the step in hand. */
    say = () => this.spec.steps.find((s) => s.id === this.machine.state)?.say;

    /** The next rung of the ladder, staying on the last once it is reached. */
    hint = (): string => {
        const step = this.spec.steps.find((s) => s.id === this.machine.state);
        if (!step) return 'nothing is wrong here now.';
        const n = this.rungs.get(step.id);
        this.rungs.set(step.id, Math.min(step.hints.length - 1, n + 1));
        return step.hints[n];
    };

    onStep = (f: (step: string) => void) => {
        this.listeners.add(f);
        return () => void this.listeners.delete(f);
    };

    /** The last step is the goal: reaching it solves the puzzle however the earlier ones went. */
    private firstUndone = () => (this.spec.steps.at(-1)!.done(this.world) ? 'solved' : (this.spec.steps.find((s) => !s.done(this.world))?.id ?? 'solved'));
}
