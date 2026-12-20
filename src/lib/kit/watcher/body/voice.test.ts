import { describe, expect, it } from 'vitest';
import { jeer, JEERS, SAYS, WATCHER_NAME, whisper, WHISPERS } from './voice';
import { COPY as STATUS } from '#lib/kit/watcher/ui/status';

describe('the Watcher in the Rain, in its own words', () => {
    it('is named in full, and whispers something different as it catches you, the same for the same', () => {
        expect(WATCHER_NAME).toBe('the Watcher in the Rain');
        expect(new Set(WHISPERS).size).toBe(WHISPERS.length);
        expect(whisper(3)).toBe(whisper(3 + WHISPERS.length));
        expect(whisper(-1)).toBe(WHISPERS.at(-1));
        expect(new Set(WHISPERS.map((_, i) => whisper(i))).size).toBe(WHISPERS.length);
    });

    it('guards what is his, and never says who it is (the ending says that)', () => {
        const all = [...WHISPERS, ...Object.values(SAYS).map((s) => (typeof s === 'string' ? s : s(1)))];
        expect(all.some((line) => /\bhis\b|\bhim\b/.test(line))).toBe(true);
        for (const line of all) expect(line).not.toMatch(/tyler|owner|hire/i);
    });

    it('speaks through the shell and the HUD in its own voice', () => {
        expect(SAYS.traced).toMatch(/^TRACED\./);
        expect(SAYS.seen(5)).toContain('signal -5');
        expect(SAYS.evaded(3)).toContain('signal +3');
        expect(STATUS.exposed.label).toBe('IT SEES YOU');
        expect(STATUS.noticed.label).toBe('SOMETHING STIRS');
    });
});

describe('the Watcher’s jeers', () => {
    it('laughs and remarks, differently each time, round again after the last, never naming itself', () => {
        expect(new Set(JEERS).size).toBe(JEERS.length);
        expect(jeer(2)).toBe(jeer(2 + JEERS.length));
        expect(jeer(-1)).toBe(JEERS.at(-1));
        // some are laughs and some are remarks
        expect(JEERS.filter((j) => /\bha/i.test(j) || /hehe/i.test(j)).length).toBeGreaterThan(2);
        expect(JEERS.filter((j) => !/\bha/i.test(j) && !/hehe/i.test(j)).length).toBeGreaterThan(2);
        for (const j of JEERS) expect(j).not.toMatch(/watcher/i);
    });
});
