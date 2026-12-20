import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import { boxes, rowsIn } from './topology-layout';
import { BUILDINGS } from './topology';
import CityMap from './CityMap.svelte';

const { show } = screens();
const mountMap = (over: Record<string, unknown> = {}) => {
    const [onclose, onrun] = [vi.fn(), vi.fn()];
    return { target: show(CityMap, { place: 'about', onclose, onrun, ...over }), onclose, onrun };
};

describe('CityMap', () => {
    it('is a dialog with the city as a system: every ward a box with its machines as dots', () => {
        const { target } = mountMap();

        expect(target.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toContain('map of the city');
        expect(target.querySelectorAll('.ward')).toHaveLength(boxes().length);
        expect(target.querySelectorAll('circle.dot').length).toBeGreaterThan(20);
        expect(target.querySelectorAll('line.way').length).toBeGreaterThan(5);
    });

    it('marks the ward the visitor is in, and nowhere else', () => {
        const { target } = mountMap({ place: 'about' });

        expect(target.querySelectorAll('.ward.here')).toHaveLength(1);
        expect(target.querySelector('.you')!.textContent).toContain('you are here');
        expect(mountMap({ place: 'nowhere' }).target.querySelector('.ward.here')).toBeNull();
    });

    it('keys the zones by colour, and a building for each section, the one you are at marked', () => {
        const { target } = mountMap({ place: 'about' });

        expect(target.querySelectorAll('.key li')).toHaveLength(5);
        expect(target.querySelectorAll('.buildings li')).toHaveLength(Object.keys(BUILDINGS).length);
        expect(target.querySelector('.buildings li.here')).not.toBeNull();
    });

    it('closes, and goes to a section on its button: closing first, then running the line', () => {
        const { target, onclose, onrun } = mountMap();
        press(target.querySelector('header button'));
        expect(onclose).toHaveBeenCalledTimes(1);
        press(target.querySelector('.buildings button'));

        expect(onclose).toHaveBeenCalledTimes(2);
        expect(onrun).toHaveBeenCalledWith(expect.stringMatching(/^cd [a-z]+/));
    });

    it('shows how each machine is while the city runs, asking again twice a second', () => {
        vi.useFakeTimers();
        const first = boxes()
            .flatMap((b) => rowsIn(b))
            .flatMap((r) => r.dots)[0].machine;
        const state = { value: 'down' };
        const health = vi.fn(() => ({ [first.id]: { state: state.value, leader: true } }));
        const { target } = mountMap({ health });
        expect(health).toHaveBeenCalledTimes(1);
        state.value = 'slow';
        vi.advanceTimersByTime(600);
        flushSync();

        expect(health).toHaveBeenCalledTimes(2);
        expect(target.querySelectorAll('circle.slow.leader')).toHaveLength(1);
    });

    it('asks nothing of a city that is not running', () => {
        vi.useFakeTimers();
        const { target } = mountMap();
        vi.advanceTimersByTime(2000);

        expect(target.querySelectorAll('circle.ok').length).toBeGreaterThan(0);
    });
});
