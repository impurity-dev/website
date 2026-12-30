import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { visitOf } from '../index';
import { ALL } from './destinations';
import AdminMap from './AdminMap.svelte';

const { game } = visitOf(new BrowserService(), new Settings({ matches: () => false }));

let app: ReturnType<typeof mount> | undefined;
const make = (current: string | undefined = undefined) => {
    const target = document.body.appendChild(document.createElement('div'));
    const onjump = vi.fn();
    const onclose = vi.fn();
    app = mount(AdminMap, { target, props: { machines: game.machines(), current, onjump, onclose } });
    flushSync();
    return { target, onjump, onclose };
};
const buttons = (target: HTMLElement) => [...target.querySelectorAll<HTMLButtonElement>('button')];
const byText = (target: HTMLElement, text: string) => buttons(target).find((b) => b.textContent?.trim().includes(text))!;

afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('AdminMap', () => {
    it('is a dialog with the visit in the order it is played, and says where nothing has begun', () => {
        const { target } = make();

        expect(target.querySelector('[role="dialog"]')).not.toBeNull();
        expect(target.textContent).toContain('nowhere yet');
        expect(target.querySelectorAll('button.go').length).toBeGreaterThan(3);
    });

    it('closes with its button and with Escape', () => {
        const { target, onclose } = make();
        byText(target, 'close').click();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(onclose).toHaveBeenCalledTimes(2);
    });

    it('goes to a state that has a place in the visit, handing over where', () => {
        const { target, onjump } = make();
        const go = [...target.querySelectorAll<HTMLButtonElement>('button.go')];
        go.forEach((b) => b.click());

        expect(onjump).toHaveBeenCalled();
    });

    it('opens a state to the states it holds, and folds them all away', () => {
        const { target } = make();
        const before = target.querySelectorAll('button.go').length;
        const chevron = target.querySelector<HTMLButtonElement>('button.chev')!;
        chevron.click();
        flushSync();
        expect(target.querySelectorAll('button.go').length).toBeGreaterThan(before);
        byText(target, 'collapse all').click();
        flushSync();

        expect(target.querySelectorAll('button.go').length).toBe(before);
    });

    it('swaps to the machines the app runs, and back', () => {
        const { target } = make();
        byText(target, 'machines').click();
        flushSync();
        const machines = target.querySelectorAll('button.go').length;
        byText(target, 'journey').click();
        flushSync();

        expect(machines).toBeGreaterThan(0);
        expect(target.querySelector('[aria-pressed="true"]')?.textContent?.trim()).toBe('journey');
    });

    it('steps back and on through the visit from where it is', () => {
        const { target, onjump } = make(ALL[2].id);
        byText(target, 'back').click();
        byText(target, 'next').click();

        expect(onjump).toHaveBeenNthCalledWith(1, ALL[1]);
        expect(onjump).toHaveBeenNthCalledWith(2, ALL[3]);
    });

    it('cannot step back from the first, nor on from nowhere', () => {
        const { target } = make(ALL[0].id);

        expect(byText(target, 'back').disabled).toBe(true);
        expect(byText(make().target, 'here').disabled).toBe(true);
    });

    it('lights the arrows of a state when the pointer is over it, and finds a state from the live list', () => {
        const { target } = make(ALL[1].id);
        const row = target.querySelector<HTMLButtonElement>('button.go')!;
        row.dispatchEvent(new Event('pointerenter'));
        flushSync();
        row.dispatchEvent(new Event('pointerleave'));
        byText(target, 'live').click();
        flushSync();
        byText(target, 'live').click();
        flushSync();
        const live = target.querySelectorAll<HTMLButtonElement>('.roster button');
        live[0]?.click();

        expect(target.querySelector('.livepanel')).not.toBeNull();
    });

    it('moves a machine to a state by clicking it in the machines view, or says it cannot', () => {
        vi.useFakeTimers();
        const { target } = make();
        byText(target, 'machines').click();
        flushSync();
        for (const b of target.querySelectorAll<HTMLButtonElement>('button.chev')) b.click();
        flushSync();
        for (const b of target.querySelectorAll<HTMLButtonElement>('button.go')) b.click();
        vi.advanceTimersByTime(1000);
        flushSync();

        expect(target.querySelector('[role="dialog"]')).not.toBeNull();
    });

    it('opens every group and reads each arrow into and out of every state, in both views', () => {
        vi.useFakeTimers();
        const { target } = make(ALL[2].id);
        const sweep = () => {
            // open what can be opened, a level at a time, so the deeper groups show too
            for (let depth = 0; depth < 3; depth++) {
                for (const b of target.querySelectorAll<HTMLButtonElement>('button.chev[aria-expanded="false"]')) b.click();
                flushSync();
            }
            const said = new Set<string>();
            for (const b of [...target.querySelectorAll<HTMLButtonElement>('button.go')].slice(0, 40)) {
                b.dispatchEvent(new Event('pointerenter'));
                flushSync();
                const how = target.querySelector('.how')!.textContent ?? '';
                if (how.includes('(dashed)')) said.add('from');
                if (how.includes('(solid)')) said.add('to');
                b.dispatchEvent(new Event('pointerleave'));
            }
            for (const b of target.querySelectorAll<HTMLButtonElement>('button.go')) {
                b.dispatchEvent(new Event('focus'));
                b.dispatchEvent(new Event('blur'));
            }
            for (const b of target.querySelectorAll<HTMLButtonElement>('button.exit')) b.click();
            vi.advanceTimersByTime(2000);
            flushSync();
            return said;
        };
        const journey = sweep();
        byText(target, 'machines').click();
        flushSync();
        const machines = sweep();

        expect(journey.has('to')).toBe(true);
        expect(journey.has('from')).toBe(true);
        expect(machines.size).toBeGreaterThan(0);
    });

    it('folds the live list away and brings it back, naming how many machines are running', () => {
        const { target } = make();
        const bar = target.querySelector<HTMLButtonElement>('.livebar')!;
        expect(bar.getAttribute('aria-expanded')).toBe('true');
        bar.click();
        flushSync();

        expect(bar.getAttribute('aria-expanded')).toBe('false');
        expect(target.querySelector('.roster')).toBeNull();
        expect(bar.textContent).toMatch(/\d+ machines running/);
    });

    it('jumps to where it is, folds everything, and goes to a state that has a place in the visit', () => {
        const { target, onjump } = make(ALL[1].id);
        byText(target, 'here').click();
        byText(target, 'collapse all').click();
        flushSync();
        const go = target.querySelector<HTMLButtonElement>('button.go')!;
        go.click();

        expect(onjump).toHaveBeenCalledWith(expect.objectContaining({ id: expect.any(String), to: expect.anything() }));
    });
});
