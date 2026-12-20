import type { CardName, Chosen } from './cards';
import type { Departure } from './departure';
import { DissolvePlan } from '#lib/app/screens/chooser/dissolve/dissolve';
import type { GpuCheck } from '#lib/app/screens/chooser/gpu/gpu-check';
import type { CardRegistry } from './chooser-registry';

/**
 * Choosing a card, by a click or by a word in the terminal: the one way in, so every card leaves
 * with the same sequence. The résumé is always open; the 3D version waits for the machine check;
 * the third is not built.
 */
export type ChoiceProps = {
    departure: Departure;
    check: GpuCheck;
    registry: CardRegistry;
    /** What each card does once the sequence is over. */
    goes: Record<Exclude<CardName, 'soon'>, () => void>;
};

export class Choice {
    constructor(private readonly props: ChoiceProps) {}

    choose = (card: CardName): Chosen => {
        if (card === 'soon') return 'soon';
        if (card === 'hack' && this.props.check.checking) return 'loading';
        this.props.departure.begin(card, () => this.plan(card), this.props.goes[card]);
        return 'going';
    };

    /** Measure the page, and tell each card how it is to be wiped away. */
    private plan(card: CardName) {
        const plan = new DissolvePlan({ chosen: card, boxes: this.props.registry.boxes() });
        this.props.registry.wipe(plan.wipes);
        return plan;
    }
}
