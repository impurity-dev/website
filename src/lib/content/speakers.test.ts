import { describe, expect, it } from 'vitest';
import { SPEAKER_IDS } from './speakers';

describe('SPEAKER_IDS', () => {
    it('names each who speaks once, the crew and the Watcher among them', () => {
        expect(new Set(SPEAKER_IDS).size).toBe(SPEAKER_IDS.length);
        for (const id of ['vesper', 'orin', 'watcher', 'butler'] as const) expect(SPEAKER_IDS).toContain(id);
    });
});
