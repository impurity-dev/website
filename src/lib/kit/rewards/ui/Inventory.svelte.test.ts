import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { MemoryStore } from '#lib/core/data/storage';
import { press, screens } from '#lib/_test/mount';
import { errandFor } from '#lib/kit/rewards/errands';
import { Inventory } from '#lib/kit/rewards/inventory';
import { InventoryRepository } from '#lib/kit/rewards/inventory-repository';
import { REWARDS } from '#lib/kit/rewards/rewards';

let held = new Inventory({ repository: new InventoryRepository({ storage: new MemoryStore() }) });
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => ({ get: () => held }) }));
const { default: InventoryScreen } = await import('./Inventory.svelte');

const { show } = screens();
const fresh = () => (held = new Inventory({ repository: new InventoryRepository({ storage: new MemoryStore() }) }));
const mountIn = (location: string) => {
    const onrun = vi.fn();
    return { target: show(InventoryScreen, { location, onrun }), onrun };
};

describe('Inventory screen', () => {
    it('offers the blackout in the hub, with a pip for each reward, none yet lit', () => {
        fresh();
        const { target, onrun } = mountIn('hub');
        press(target.querySelector('.dock button'));

        expect(target.querySelectorAll('.pips i')).toHaveLength(REWARDS.length);
        expect(target.querySelectorAll('.pips i.on')).toHaveLength(0);
        expect(target.querySelector('.pips')!.getAttribute('aria-label')).toBe(`0 of ${REWARDS.length} recovered`);
        expect(onrun).toHaveBeenCalledWith('blackout');
    });

    it('offers nothing in a place with no reward, when nothing is held', () => {
        fresh();

        expect(mountIn('nowhere').target.querySelector('.dock button')).toBeNull();
    });

    it('says how far the errand here has come, until it is done', () => {
        fresh();
        const errand = errandFor('experience')!;
        const { target } = mountIn('experience');

        expect(target.querySelector('.errand')!.textContent).toContain(`0 of ${errand.need}`);
        held.note(errand.files.slice(0, 1));
        flushSync();
        expect(target.querySelector('.errand em')!.textContent).toBe(`1 of ${errand.need}`);
    });

    it('offers to recover the reward once the errand is done, and asks the shell to take it', () => {
        fresh();
        const errand = errandFor('experience')!;
        held.note(errand.files);
        const { target, onrun } = mountIn('experience');
        press(target.querySelector('.take'));

        expect(target.querySelector('.take')!.textContent).toContain('recover');
        expect(onrun).toHaveBeenCalledWith('take');
    });

    it('shows what was recovered and what is behind it, until the visitor goes on', () => {
        fresh();
        const errand = errandFor('experience')!;
        held.note(errand.files);
        const { target } = mountIn('experience');
        held.take('experience');
        flushSync();

        expect(target.querySelector('.card')!.getAttribute('aria-label')).toBe('reward recovered');
        expect(target.querySelector('.card h2')!.textContent).toBeTruthy();
        expect(target.querySelectorAll('.card li').length).toBeGreaterThan(0);
        press(target.querySelector('.card button'));
        expect(target.querySelector('.card')).toBeNull();
        expect(target.querySelectorAll('.pips i.on')).toHaveLength(1);
    });

    it('shows no errand for a reward already held', () => {
        fresh();
        held.note(errandFor('experience')!.files);
        held.take('experience');

        expect(mountIn('experience').target.querySelector('.errand')).toBeNull();
    });
});
