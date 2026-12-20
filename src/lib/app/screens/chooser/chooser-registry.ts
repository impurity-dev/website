import type { CardName } from './cards';
import type { Box, Wipe } from '#lib/app/screens/chooser/dissolve/dissolve';

/**
 * The cards as they stand on the page. Each card puts itself here when it is made and takes
 * itself off when it goes, so what needs to know where they are (the dissolve) asks here and not
 * the page's elements.
 */
export class CardRegistry {
    private readonly cards = new Map<CardName, HTMLElement>();

    /** A card is on the page; the way to take it off again. */
    add = (name: CardName, element: HTMLElement) => {
        this.cards.set(name, element);
        return () => {
            if (this.cards.get(name) === element) this.cards.delete(name);
        };
    };

    /** Where every card is now. */
    boxes = (): Map<CardName, Box> => new Map([...this.cards].map(([name, element]) => [name, element.getBoundingClientRect()]));

    /** Tell each card how it is to be wiped away (the CSS reads these). */
    wipe = (wipes: ReadonlyMap<CardName, Wipe>) => {
        for (const [name, { to, wait, span }] of wipes) {
            const style = this.cards.get(name)?.style;
            style?.setProperty('--to', to);
            style?.setProperty('--wave', `${wait.toFixed(3)}s`);
            style?.setProperty('--span', `${span.toFixed(3)}s`);
        }
    };
}
