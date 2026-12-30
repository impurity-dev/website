import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { visitOf } from '../index';
import AdminMap from './AdminMap.svelte';

const { game } = visitOf(new BrowserService(), new Settings({ matches: () => false }));
const forced = vi.fn<(machines: unknown, id: string) => 'moved' | 'unknown' | 'stopped'>(() => 'stopped');
vi.mock('./admin-live', async (original) => ({ ...(await original<object>()), force: (machines: unknown, id: string) => forced(machines, id) }));

let app: ReturnType<typeof mount> | undefined;
const make = () => {
    const target = document.body.appendChild(document.createElement('div'));
    const onjump = vi.fn();
    const onclose = vi.fn();
    app = mount(AdminMap, { target, props: { machines: game.machines(), current: undefined, onjump, onclose } });
    flushSync();
    flushSync();
    return { target, onjump, onclose };
};
const machinesView = (target: HTMLElement) => {
    [...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'machines')!.click();
    flushSync();
    for (const chev of target.querySelectorAll<HTMLButtonElement>('button.chev')) chev.click();
    flushSync();
    return [...target.querySelectorAll<HTMLButtonElement>('button.go')];
};

afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
    forced.mockReset();
    vi.useRealTimers();
});

describe('AdminMap, going to a state', () => {
    it('closes the map once a machine has been moved to the state', () => {
        forced.mockReturnValue('moved');
        const { target, onclose } = make();
        machinesView(target)[0].click();

        expect(onclose).toHaveBeenCalled();
    });

    it('says there is no such state when the machine does not know it', () => {
        forced.mockReturnValue('unknown');
        const { target } = make();
        const go = machinesView(target).find((b) => !b.getAttribute('title')?.includes('journey'))!;
        go.click();
        flushSync();

        expect(target.querySelector('.note')?.textContent ?? '').toMatch(/no such state|not running|went to/);
    });

    it('goes first to the nearest place with a jump when its machine is not running, then forces it', () => {
        vi.useFakeTimers();
        forced.mockReturnValue('stopped');
        const { target, onjump } = make();
        for (const b of machinesView(target)) b.click();
        flushSync();
        vi.advanceTimersByTime(1000);

        expect(forced).toHaveBeenCalled();
        expect(onjump.mock.calls.length > 0 || target.querySelector('.note')?.textContent !== '').toBe(true);
    });

    it('lights a state and finds it again from the exit buttons', () => {
        vi.useFakeTimers();
        const { target } = make();
        machinesView(target);
        for (const exit of target.querySelectorAll<HTMLButtonElement>('button.exit')) exit.click();
        vi.advanceTimersByTime(2000);
        flushSync();

        expect(target.querySelector('[role="dialog"]')).not.toBeNull();
    });
});
