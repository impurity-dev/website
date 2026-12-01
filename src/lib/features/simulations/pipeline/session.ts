/** One running pipeline, shared by the panel and the terminal. */
import { Runner } from '$lib/features/simulations/viz';
import { SCENARIOS, ScenarioRun } from './scenarios';
import { NODES, Pipeline } from './system';

/** Long enough to be flowing steadily before anyone looks. */
const WARM_UP = 12_000;

export class PipelineSession extends Runner {
	pipeline!: Pipeline;
	scenario: ScenarioRun | undefined;

	constructor(private readonly seed = 11) {
		super();
		this.reset();
	}

	reset = () => {
		this.pipeline = new Pipeline(this.seed);
		this.pipeline.run(WARM_UP);
		this.pipeline.history.length = 0;
		this.pipeline.incidents.length = 0;
		this.scenario = undefined;
		this.changed();
	};

	advance = (ms: number) => {
		this.pipeline.run(ms);
		this.scenario?.tick();
	};

	play = (id: string) => {
		const scenario = SCENARIOS.find((s) => s.id === id);
		if (!scenario) return false;
		// start from a healthy system, so what is seen is the scenario's doing
		this.heal();
		this.paused = false;
		this.scenario = new ScenarioRun(scenario, this.pipeline);
		this.changed();
		return true;
	};

	repair = () => {
		this.scenario = undefined;
		this.heal();
		this.changed();
	};

	private heal = () => {
		this.pipeline.repair();
		// damage done with a safeguard off outlives the fault: rebuild before going on
		if (this.pipeline.safety.broken.size) this.pipeline.rebuild();
	};

	resolve = (name: string) => NODES.find((n) => n.id === name.toLowerCase())?.id;
}
