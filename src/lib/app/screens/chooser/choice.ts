import type { CardName, Chosen } from './cards';
import type { Departure } from './departure';
import { DissolvePlan } from './dissolve';
import type { GpuCheck } from './gpu-check';
import type { CardRegistry } from './registry';

/**
 * Choosing a card, by a click or by a word in the terminal: the one way in, so every card leaves
 * with the same sequence. The résumé is always open; the 3D version waits for the machine check;
 * the third is not built.
 */
export class Choice {
	constructor(
		private readonly departure: Departure,
		private readonly check: GpuCheck,
		private readonly registry: CardRegistry,
		/** What each card does once the sequence is over. */
		private readonly goes: Record<Exclude<CardName, 'soon'>, () => void>
	) {}

	choose = (card: CardName): Chosen => {
		if (card === 'soon') return 'soon';
		if (card === 'hack' && this.check.checking) return 'loading';
		this.departure.begin(card, () => this.plan(card), this.goes[card]);
		return 'going';
	};

	/** Measure the page, and tell each card how it is to be wiped away. */
	private plan(card: CardName) {
		const plan = new DissolvePlan(card, this.registry.boxes());
		this.registry.wipe(plan.wipes);
		return plan;
	}
}
