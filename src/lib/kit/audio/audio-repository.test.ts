import { describe, expect, it } from 'vitest';
import { MemoryStore } from '#lib/core/data/storage';
import { AudioRepository, DEFAULT_VOLUME } from './audio-repository';

describe('AudioRepository', () => {
    it('gives back what was saved', () => {
        const storage = new MemoryStore();
        new AudioRepository({ storage }).saveSettings({ muted: true, volume: 0.25 });
        expect(new AudioRepository({ storage }).settings()).toEqual({ muted: true, volume: 0.25 });
    });

    it('gives the defaults for nothing, rubbish, or a volume out of range', () => {
        const storage = new MemoryStore();
        const fresh = { muted: false, volume: DEFAULT_VOLUME };
        expect(new AudioRepository({ storage }).settings()).toEqual(fresh);
        storage.setItem('site.audio.settings', '{"muted":true,"volume":3}');
        expect(new AudioRepository({ storage }).settings()).toEqual(fresh);
        storage.setItem('site.audio.settings', 'nonsense');
        expect(new AudioRepository({ storage }).settings()).toEqual(fresh);
    });
});
