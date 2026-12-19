import { describe, expect, it } from 'vitest';
import { screens } from '#lib/_test/mount';
import Portrait from './Portrait.svelte';

const { show } = screens();

describe('Portrait', () => {
    it('is a drawn head, whole when resolved and not otherwise', () => {
        const whole = show(Portrait, { resolved: true }).innerHTML;
        const blurred = show(Portrait, { resolved: false }).innerHTML;

        expect(whole).toContain('<svg');
        expect(blurred).not.toBe(whole);
    });

    it('shows its mesh of nodes only when asked, and moves the pupil where it is told', () => {
        const plain = show(Portrait, {}).innerHTML;
        const meshed = show(Portrait, { nodes: true }).innerHTML;
        const looking = show(Portrait, { pupil: 5 }).innerHTML;

        expect(meshed.length).toBeGreaterThan(plain.length);
        expect(looking).not.toBe(plain);
    });
});
