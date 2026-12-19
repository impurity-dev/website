import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, vi } from 'vitest';

/** A 2d canvas that takes any drawing without showing it. */
export const flatContext = (): Record<string, unknown> =>
    new Proxy(
        {},
        {
            get: (_, key) => (key === 'canvas' ? { width: 100, height: 100 } : key === 'measureText' ? () => ({ width: 10 }) : () => flatContext()),
            set: () => true
        }
    );

/**
 * Screens for a test file: `show` mounts a component into the page and settles it; each is taken
 * down after the test. Call once at the top of the file.
 */
export const screens = () => {
    const apps: ReturnType<typeof mount>[] = [];
    const clear = () => {
        for (const app of apps.splice(0)) void unmount(app);
        document.body.innerHTML = '';
    };
    afterEach(() => {
        clear();
        vi.useRealTimers();
    });
    return {
        /** Take every screen down now, as when the page leaves. */
        clear,
        show: (component: Component<never>, props: Record<string, unknown> = {}) => {
            const target = document.body.appendChild(document.createElement('div'));
            apps.push(mount(component as unknown as Component<Record<string, unknown>>, { target, props }));
            flushSync();
            return target;
        }
    };
};

/** Click an element and let the page settle. */
export const press = (el: Element | null | undefined) => {
    (el as HTMLElement).click();
    flushSync();
};
