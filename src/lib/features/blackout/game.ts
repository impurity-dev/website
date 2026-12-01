/**
 * The last fight: four waves against a failing city. Pure state advanced by `choose` and
 * `tick`; it knows nothing about rendering. `subscribe` follows the Svelte store
 * contract.
 *
 * There is no countdown, but trouble spreads while it is left alone. A lost wave starts
 * over, only that wave; after two losses the crew says what to try. Missing rewards make
 * it harder to read, never impossible, and `close` leaves at any moment.
 */
import { Machine } from '$lib/core/machine';
import { REWARDS, type RewardId } from '$lib/features/rewards/rewards';
import type { AnyWave, Gauge, Node } from './wave';
import { WAVES } from './waves';

export type Phase = 'closed' | 'door' | 'briefing' | 'fight' | 'lost' | 'cleared' | 'review';

/** Losses of one wave before the crew steps in unasked. */
export const MERCY_LOSSES = 2;
/** Once the crew has stepped in, trouble spreads this much more slowly. */
export const MERCY_SLOWDOWN = 0.6;
/** Longest step taken at once, so a stalled tab cannot lose the city in one frame. */
const MAX_STEP = 0.25;

export type Entry = { wave: string; action: string; label: string; say: string; mistake: boolean };

export type Choice = { id: string; label: string; detail: string | undefined; hinted: boolean };

export type Snapshot = {
	phase: Phase;
	wave: number;
	/** Percent of the city gone dark in this wave. */
	darkness: number;
	/** The latest thing that happened. */
	news: string;
	mistake: boolean;
	gauges: Gauge[];
	nodes: Node[];
	choices: Choice[];
	held: readonly RewardId[];
	losses: number;
	/** A hint can be asked for. */
	canAsk: boolean;
	log: readonly Entry[];
};

export class Blackout {
	/** It can be left, or walked up to afresh, from anywhere. */
	readonly phases = new Machine<Phase>({
		id: 'fight',
		initial: 'closed',
		states: {
			closed: { to: ['door'] },
			door: { to: ['briefing', 'door', 'closed'] },
			briefing: { to: ['fight', 'door', 'closed'] },
			fight: { to: ['lost', 'cleared', 'door', 'closed'] },
			lost: { to: ['briefing', 'door', 'closed'] },
			cleared: { to: ['briefing', 'review', 'door', 'closed'] },
			review: { to: ['door', 'closed'] }
		}
	});
	private index = 0;
	private darkness = 0;
	private news = '';
	private mistake = false;
	private losses = 0;
	private asked = false;
	private held: readonly RewardId[] = [];
	private log: Entry[] = [];
	private state: unknown;
	private readonly subscribers = new Set<(snapshot: Snapshot) => void>();
	private current: Snapshot;

	constructor(private readonly waves: readonly AnyWave[] = WAVES) {
		this.state = waves[0].init();
		this.phases.start();
		this.current = this.build();
	}

	snapshot = () => this.current;

	subscribe = (run: (snapshot: Snapshot) => void) => {
		this.subscribers.add(run);
		run(this.current);
		return () => {
			this.subscribers.delete(run);
		};
	};

	private get phase() {
		return this.phases.state;
	}

	get open() {
		return this.phase !== 'closed';
	}

	get spec() {
		return this.waves[this.index];
	}

	get missing() {
		return REWARDS.filter((r) => !this.held.includes(r.id));
	}

	/** Walk up to the fight, carrying whatever was collected. */
	enter = (held: readonly RewardId[]) => {
		this.held = [...held];
		this.index = 0;
		this.log = [];
		this.losses = 0;
		this.reset('door');
	};

	close = () => {
		if (this.open) this.phases.go('closed');
		this.publish();
	};

	/** Move on from the door, a briefing, a lost wave or a cleared one. */
	proceed = () => {
		if (this.phase === 'door') this.reset('briefing');
		else if (this.phase === 'briefing') {
			this.phases.go('fight');
			this.publish();
		} else if (this.phase === 'lost') this.reset('briefing');
		else if (this.phase === 'cleared') {
			if (this.index === this.waves.length - 1) {
				this.phases.go('review');
				this.publish();
			} else {
				this.index++;
				this.losses = 0;
				this.reset('briefing');
			}
		}
	};

	choose = (id: string) => {
		if (this.phase !== 'fight') return false;
		const action = this.spec.actions.find((a) => a.id === id);
		if (!action || (action.when && !action.when(this.state))) return false;
		const { say, harm = 0 } = action.run(this.state);
		this.news = say;
		this.mistake = harm > 0;
		this.asked = false;
		this.log.push({
			wave: this.spec.id,
			action: id,
			label: action.label,
			say,
			mistake: harm > 0
		});
		this.spread(harm);
		this.settle();
		return true;
	};

	ask = () => {
		if (this.phase !== 'fight' || !this.current.canAsk) return;
		this.asked = true;
		this.publish();
	};

	tick = (dt: number) => {
		if (this.phase !== 'fight') return;
		const step = Math.min(MAX_STEP, Math.max(0, dt));
		const event = this.spec.tick(this.state, step);
		if (event) {
			this.news = event;
			this.mistake = false;
		}
		this.spread(this.spec.harm(this.state) * step);
		this.settle();
	};

	private spread = (harm: number) => {
		const pace = this.losses >= MERCY_LOSSES ? MERCY_SLOWDOWN : 1;
		this.darkness = Math.min(100, this.darkness + harm * pace);
	};

	private settle = () => {
		if (this.darkness >= 100) {
			this.losses++;
			this.phases.go('lost');
		} else if (this.spec.solved(this.state)) {
			this.phases.go('cleared');
		}
		this.publish();
	};

	private reset = (phase: Phase) => {
		this.phases.go(phase);
		this.state = this.spec.init();
		this.darkness = 0;
		this.news = '';
		this.mistake = false;
		this.asked = false;
		this.publish();
	};

	private build = (): Snapshot => {
		const spec = this.spec;
		const mercy = this.losses >= MERCY_LOSSES;
		const hint = mercy || this.asked ? spec.hint(this.state) : undefined;
		const kit = this.held.includes('kit');
		return {
			phase: this.phase,
			wave: this.index,
			darkness: this.darkness,
			news: this.news,
			mistake: this.mistake,
			gauges: spec.gauges(this.state),
			nodes: spec.nodes(this.state),
			choices: spec.actions
				.filter((a) => !a.when || a.when(this.state))
				.map((a) => ({
					id: a.id,
					label: a.label,
					detail: kit ? a.detail : undefined,
					hinted: a.id === hint
				})),
			held: this.held,
			losses: this.losses,
			canAsk: this.held.includes('line') && !mercy,
			log: [...this.log]
		};
	};

	private publish = () => {
		this.current = this.build();
		this.subscribers.forEach((run) => run(this.current));
	};
}

export const blackout = new Blackout();
