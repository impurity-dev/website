import { afterEach, describe, expect, it, vi } from 'vitest';
import { elementFor, highlight, show } from './navigate';

type Fake = {
    classList: { add: (c: string) => void; remove: (c: string) => void };
    closest: (s: string) => { setAttribute: (a: string, v: string) => void } | null;
    scrollIntoView: (o: object) => void;
};
const fake = (): Fake & { classes: Set<string>; details: { setAttribute: ReturnType<typeof vi.fn> }; scrolled: ReturnType<typeof vi.fn> } => {
    const classes = new Set<string>();
    const details = { setAttribute: vi.fn() };
    const scrolled = vi.fn();
    return { classes, details, scrolled, classList: { add: (c) => void classes.add(c), remove: (c) => void classes.delete(c) }, closest: () => details, scrollIntoView: scrolled };
};
const page = (found: Record<string, Fake>) => {
    vi.stubGlobal('document', { querySelector: (selector: string) => found[/data-path="(.*)"/.exec(selector)![1]] ?? null });
    vi.stubGlobal('CSS', { escape: (s: string) => s });
};

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('elementFor', () => {
    it('finds the element for a path, or for the nearest directory above it that has one', () => {
        const home = {} as Element;
        const lookup = (path: string) => (path === '/home/tyler' ? home : null);

        expect(elementFor('/home/tyler', lookup)).toBe(home);
        expect(elementFor('/home/tyler/about/profile.txt', lookup)).toBe(home);
    });

    it('is none when no directory above has one', () => {
        expect(elementFor('/a/b', () => null)).toBeUndefined();
    });
});

describe('highlight', () => {
    it('lights each element once however many paths point at it, then lets it go', () => {
        vi.useFakeTimers();
        const el = fake();
        page({ '/home/tyler': el });
        highlight(['/home/tyler/a', '/home/tyler/b']);

        expect(el.classes.has('pinged')).toBe(true);
        vi.advanceTimersByTime(3000);
        expect(el.classes.has('pinged')).toBe(false);
    });
});

describe('show', () => {
    it('opens what is folded away that holds it, scrolls to it and lights it', () => {
        vi.useFakeTimers();
        const el = fake();
        page({ '/home/tyler/about': el });
        show('/home/tyler/about');

        expect(el.details.setAttribute).toHaveBeenCalledWith('open', '');
        expect(el.scrolled).toHaveBeenCalledWith({ block: 'start' });
        expect(el.classes.has('pinged')).toBe(true);
    });

    it('goes to the file rather than the directory when one is read', () => {
        const dir = fake();
        const file = fake();
        page({ '/d': dir, '/d/f': file });
        show('/d', '/d/f');

        expect(file.scrolled).toHaveBeenCalled();
        expect(dir.scrolled).not.toHaveBeenCalled();
    });

    it('does not light the top of the page, and does nothing for a path with no element', () => {
        const root = fake();
        page({ '/': root });
        show('/');
        expect(root.scrolled).toHaveBeenCalled();
        expect(root.classes.size).toBe(0);
        page({});

        expect(() => show('/nowhere')).not.toThrow();
    });

    it('shows the top of the page without lighting it, and a path with nothing folded round it', () => {
        const top = fake();
        top.closest = () => null;
        page({ '/': top });
        show('/');

        expect(top.scrolled).toHaveBeenCalledWith({ block: 'start' });
        expect(top.classes.size).toBe(0);
    });
});
