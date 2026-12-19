import { describe, expect, it } from 'vitest';
import { screens } from '#lib/_test/mount';
import { QUORUM_SECONDS } from '#lib/visit/arcade/room/floor';
import Vote from './Vote.svelte';

const { show } = screens();

describe('Vote', () => {
    it('asks for a phrase to be typed, QUORUM wanting two of three to agree', () => {
        const target = show(Vote, { vote: { phrase: 'commit lap', left: undefined } });

        expect(target.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe('QUORUM asks for a vote');
        expect(target.querySelector('.phrase')!.textContent).toBe('commit lap');
        expect(target.textContent).toContain('TWO OF THREE');
    });

    it('has no clock while the vote waits for the quorum', () => {
        const target = show(Vote, { vote: { phrase: 'x', left: undefined } });

        expect(target.querySelector('.timer')).toBeNull();
    });

    it('shows the seconds left and drains a bar as they go', () => {
        const target = show(Vote, { vote: { phrase: 'x', left: QUORUM_SECONDS / 2 } });

        expect(target.querySelector('.head')!.textContent).toContain(`${Math.ceil(QUORUM_SECONDS / 2)}s`);
        expect(target.querySelector<HTMLElement>('.timer div')!.style.transform).toBe('scaleX(0.5)');
    });

    it('never drains below nothing', () => {
        expect(show(Vote, { vote: { phrase: 'x', left: -3 } }).querySelector<HTMLElement>('.timer div')!.style.transform).toBe('scaleX(0)');
    });
});
