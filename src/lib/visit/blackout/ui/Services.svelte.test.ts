import { describe, expect, it } from 'vitest';
import { screens } from '#lib/_test/mount';
import type { Node } from '#lib/visit/blackout/waves/wave-spec';
import Services from './Services.svelte';

const { show } = screens();
const NODES: Node[] = [
    { id: 'api', label: 'API', tone: 'good', calls: ['db', 'cache'], critical: true },
    { id: 'db', label: 'Database', tone: 'bad', culprit: true },
    { id: 'cache', label: 'Cache', tone: 'warn' }
];
const services = (over: Record<string, unknown> = {}) => show(Services, { nodes: NODES, wired: false, prioritised: false, watched: false, ...over });

describe('Services', () => {
    it('is a list of the services, each unknown without the Lens, but for the source of the trouble', () => {
        const items = [...services().querySelectorAll('li')];

        expect(items.map((i) => i.classList[0])).toEqual(['unknown', 'bad', 'unknown']);
        expect(items[1].className).toContain('culprit');
        expect(items[1].textContent).toContain('source');
    });

    it('shows each one’s health with the Lens: healthy, struggling, failing', () => {
        const text = services({ watched: true }).textContent!;

        expect(text).toContain('healthy');
        expect(text).toContain('struggling');
        expect(text).toContain('failing');
    });

    it('labels everything CRITICAL without the Objective, and only what must stay up with it', () => {
        expect(services().querySelectorAll('.critical')).toHaveLength(3);
        const kept = services({ prioritised: true }).querySelectorAll('.critical');

        expect(kept).toHaveLength(1);
        expect(kept[0].textContent).toBe('MUST STAY UP');
    });

    it('draws what calls what with the Map, and a napkin without', () => {
        const wired = services({ wired: true });
        expect(wired.querySelector('.calls')!.textContent).toBe('→ Database, Cache');
        expect(wired.querySelector('.napkin')).toBeNull();

        expect(services().querySelector('.napkin')!.textContent).toContain('the cloud?');
    });
});
