import { MAX_STEP } from './time';
import { UpdateList, type TickTimer } from './tickable';

/** The simulations' step: they advance in whole steps of this, whatever the frame rate. */
export const FIXED_STEP = 1 / 60;

export type GameLoopProps = {
	/** Longest frame taken at once (a stalled tab): the rest of it is lost. */
	maxStep?: number;
	/**
	 * Step of the `fixed` systems. Left out, there are none: only `frame` runs, with the
	 * frame's own step.
	 */
	fixedStep?: number;
	time?: TickTimer;
};

/**
 * One frame of the game, whoever feeds it (the page's clock, Babylon's render loop). The wall
 * time since the last frame is clamped to `maxStep`; the `fixed` systems (the simulations) then
 * run in whole steps of `fixedStep` from what has built up, and the `frame` systems run once
 * with the clamped step. Fixed first: what is drawn reads the state the simulations just left.
 */
export class GameLoop {
	/** Run once a frame with its (clamped) step: what is drawn and heard. */
	readonly frame: UpdateList;
	/** Run in whole fixed steps: what must not depend on the frame rate. */
	readonly fixed: UpdateList;
	private readonly maxStep: number;
	private readonly fixedStep: number | undefined;
	private owed = 0;

	constructor(props: GameLoopProps = {}) {
		this.maxStep = props.maxStep ?? MAX_STEP;
		this.fixedStep = props.fixedStep;
		this.frame = new UpdateList({ time: props.time });
		this.fixed = new UpdateList({ time: props.time });
	}

	/** The step the frame's systems are given for `wall` seconds. */
	clamp = (wall: number) => Math.min(this.maxStep, Math.max(0, wall));

	/** Run a frame of `wall` seconds. Returns the clamped step the frame's systems saw. */
	advance = (wall: number): number => {
		const dt = this.clamp(wall);
		const step = this.fixedStep;
		if (step) {
			this.owed += dt;
			// a tolerance, so three steps of a 60th are not a hair short of 0.05
			while (this.owed >= step - 1e-9) {
				this.fixed.update(step);
				this.owed -= step;
			}
			this.owed = Math.max(0, this.owed);
		}
		this.frame.update(dt);
		return dt;
	};
}
