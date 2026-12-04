/**
 * A puzzle is a list of steps, each saying what the world must look like next, not which keys
 * to type, so any correct way works (the hub's chapters, the arcade's lessons). The puzzle's own machine rests at the first step the world
 * has not reached, and ends `solved`. It owns a hint ladder: the crew says what is wrong, `hint`
 * says a little more each time, and the last rung names the command.
 */
import { Machine } from '$lib/core/machine';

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

export const createPuzzle = <W>(spec: PuzzleSpec<W>, world: W) => {
	const ids = [...spec.steps.map((s) => s.id), 'solved'];
	/** The last step is the goal: reaching it solves the puzzle however the earlier ones went. */
	const firstUndone = () =>
		spec.steps.at(-1)!.done(world)
			? 'solved'
			: (spec.steps.find((s) => !s.done(world))?.id ?? 'solved');
	const states = Object.fromEntries(
		ids.map((id) => [
			id,
			{
				to: ids.filter((other) => other !== id),
				on: {
					// a step may be reached and then undone (unmounting): the puzzle follows the world,
					// except that solved is for good
					check: () =>
						id === 'solved' ? undefined : firstUndone() === id ? undefined : firstUndone(),
					solve: () => 'solved'
				}
			}
		])
	);
	const machine = new Machine<string, Input>({ id: 'puzzle', initial: ids[0], states });
	const rungs = new Map<string, number>();
	const listeners = new Set<(step: string) => void>();
	machine.onChange((c) => listeners.forEach((f) => f(c.to)));

	const api = {
		spec,
		machine,
		get step() {
			return machine.state;
		},
		get solved() {
			return machine.state === 'solved';
		},
		start: () => {
			machine.start();
			machine.send({ type: 'check' });
		},
		stop: () => machine.stop(),
		/** The world changed: see how far it has come. */
		check: () => void machine.send({ type: 'check' }),
		/** Leave the puzzle solved (skip, ghost). */
		solve: () => void machine.send({ type: 'solve' }),
		/** What the crew has to say about the step in hand. */
		say: () => spec.steps.find((s) => s.id === machine.state)?.say,
		/** The next rung of the ladder, staying on the last once it is reached. */
		hint: (): string => {
			const step = spec.steps.find((s) => s.id === machine.state);
			if (!step) return 'nothing is wrong here now.';
			const n = rungs.get(step.id) ?? 0;
			rungs.set(step.id, Math.min(step.hints.length - 1, n + 1));
			return step.hints[n];
		},
		onStep: (f: (step: string) => void) => {
			listeners.add(f);
			return () => void listeners.delete(f);
		}
	};
	return api;
};
export type Puzzle<W> = ReturnType<typeof createPuzzle<W>>;
