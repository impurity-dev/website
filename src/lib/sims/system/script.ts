/** A fault worth watching, as a short script: what to do, when, and what to look for. */
export type Step<World> = {
    /** Simulated milliseconds after the scenario starts. */
    at: number;
    /** What is happening and what to watch for. */
    note: string;
    run?: (world: World) => void;
};

export type Scripted<World> = {
    id: string;
    title: string;
    summary: string;
    steps: Step<World>[];
};

type Timed = { now: number; log: (kind: 'fault', text: string) => void };

export type ScriptRunProps<World extends Timed> = {
    scenario: Scripted<World>;
    world: World;
};

/** Plays a scenario against a simulation as simulated time passes. */
export class ScriptRun<World extends Timed> {
    private next = 0;
    note = '';
    private readonly started: number;

    readonly scenario: Scripted<World>;
    private readonly world: World;

    constructor(props: ScriptRunProps<World>) {
        const { scenario, world } = props;
        this.scenario = scenario;
        this.world = world;
        this.started = world.now;
        world.log('fault', `scenario: ${scenario.title}`);
        this.tick();
    }

    get done() {
        return this.next >= this.scenario.steps.length;
    }

    tick = () => {
        const steps = this.scenario.steps;
        while (!this.done && this.world.now - this.started >= steps[this.next].at) {
            const step = steps[this.next++];
            step.run?.(this.world);
            this.note = step.note;
        }
    };
}
