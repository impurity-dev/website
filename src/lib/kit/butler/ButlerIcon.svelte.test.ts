import { describe, expect, it } from 'vitest';
import { screens } from '#lib/_test/mount';
import ButlerIcon from './ButlerIcon.svelte';

const { show } = screens();

describe('ButlerIcon', () => {
    it('is WINSLOW’s icon, labelled for a screen reader', () => {
        const target = show(ButlerIcon);

        expect(target.querySelector('svg')).not.toBeNull();
        expect(target.innerHTML).toContain('WINSLOW');
    });

    it('takes another label and size, and looks different once overrun', () => {
        const calm = show(ButlerIcon, { size: '3rem', label: 'BUTLER' });
        const overrun = show(ButlerIcon, { overrun: true });

        expect(calm.innerHTML).toContain('BUTLER');
        expect(calm.innerHTML).toContain('3rem');
        expect(overrun.innerHTML).not.toBe(show(ButlerIcon).innerHTML);
    });
});
