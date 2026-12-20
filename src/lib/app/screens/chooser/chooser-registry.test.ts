import { describe, expect, it, vi } from 'vitest';
import { CardRegistry } from './chooser-registry';

const element = (box = { x: 1, y: 2, width: 3, height: 4 }) => {
    const style = { setProperty: vi.fn() };
    return { el: { style, getBoundingClientRect: () => box } as unknown as HTMLElement, style };
};

describe('CardRegistry', () => {
    it('knows where each card is now, by name', () => {
        const registry = new CardRegistry();
        registry.add('alpha' as never, element({ x: 1, y: 2, width: 3, height: 4 }).el);

        expect(registry.boxes().get('alpha' as never)).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    });

    it('forgets a card that takes itself off, but not one that has been replaced since', () => {
        const registry = new CardRegistry();
        const first = element().el;
        const off = registry.add('alpha' as never, first);
        const second = element({ x: 9, y: 9, width: 9, height: 9 }).el;
        registry.add('alpha' as never, second);
        off();

        expect(registry.boxes().get('alpha' as never)).toMatchObject({ x: 9 });
        const gone = new CardRegistry();
        gone.add('beta' as never, first)();
        expect(gone.boxes().size).toBe(0);
    });

    it('tells each card how it is to be wiped away, and leaves out the ones it does not hold', () => {
        const registry = new CardRegistry();
        const a = element();
        registry.add('alpha' as never, a.el);
        registry.wipe(
            new Map([
                ['alpha', { to: 'left', wait: 0.12345, span: 0.5 }],
                ['ghost', { to: 'right', wait: 0, span: 1 }]
            ]) as never
        );

        expect(a.style.setProperty.mock.calls).toEqual([
            ['--to', 'left'],
            ['--wave', '0.123s'],
            ['--span', '0.500s']
        ]);
    });
});
