import { describe, expect, it } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { ESPRESSO_CARD, ESPRESSO_FACTS, HOURS, NOODLE_FACTS, NOODLE_MENU, drink, eat } from './stall-menus';

const content = JSON.stringify(RESUME);
/** Every number written on a menu or a fact (99.99%+, 30-50%, 25%+, $50K...). */
const numbers = (lines: readonly string[]) =>
    lines
        .join(' ')
        .match(/\$?\d[\d.,-]*%?\+?K?/g)
        ?.filter((n) => n !== '11408') ?? [];

describe('the noodle stall and the espresso bar', () => {
    it('stay a noodle stall and an espresso bar', () => {
        expect(NOODLE_MENU.join(' ')).toMatch(/shoyu · miso · black garlic/);
        expect(ESPRESSO_CARD.join(' ')).toMatch(/ristretto .* espresso · macchiato · cappuccino/);
    });

    it('take every résumé number they print from the résumé', () => {
        const printed = numbers([...NOODLE_MENU, ...ESPRESSO_CARD, ...NOODLE_FACTS, ...ESPRESSO_FACTS, HOURS]);
        expect(printed.length).toBeGreaterThan(2);
        for (const n of printed) expect(content).toContain(n);
    });

    it('give facts that are the résumé’s own words', () => {
        const true_ = [...RESUME.metrics.map((m) => `${m.value} ${m.label}`), ...RESUME.distributed.map((d) => `${d.title}: ${d.detail}`)];
        for (const fact of [...NOODLE_FACTS, ...ESPRESSO_FACTS]) expect(true_).toContain(fact);
        expect(new Set([...NOODLE_FACTS, ...ESPRESSO_FACTS]).size).toBe(4);
    });

    it('keep what was hidden in them', () => {
        expect(NOODLE_MENU.at(-1)).toMatch(/11408 bowls/);
        expect(ESPRESSO_CARD.at(-1)).toBe('pulled once. no retries.');
    });
});

describe('the deed that makes the steam', () => {
    const ctx = (here: string, state = {}) => ({ here, state, args: [] }) as never;

    it('is one deed for the first bowl and the first cup, and none for a second or a refusal', () => {
        const bowl = eat(ctx('stall'));
        expect(bowl.deed).toEqual({ verb: 'eat', thing: 'noodles' });
        expect(eat(ctx('stall', bowl.state)).deed).toBeUndefined();
        expect(eat(ctx('street')).deed).toBeUndefined();
        expect(eat(ctx('street')).error).toMatch(/nothing to eat/);
        const cup = drink(ctx('cafe'));
        expect(cup.deed).toEqual({ verb: 'drink', thing: 'espresso' });
        expect(drink(ctx('street')).deed).toBeUndefined();
    });
});
