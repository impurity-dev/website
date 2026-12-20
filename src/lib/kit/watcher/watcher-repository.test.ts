import { describe, expect, it } from 'vitest';
import { MemoryStore } from '#lib/core/data/storage';
import { WatcherRepository } from './watcher-repository';

describe('WatcherRepository', () => {
    it('keeps the standing for the visit', () => {
        const storage = new MemoryStore();
        new WatcherRepository({ storage }).save({ integrity: 40, ghost: true, since: 2 });

        expect(new WatcherRepository({ storage }).load()).toEqual({ integrity: 40, ghost: true, since: 2 });
    });

    it('has nothing when nothing was kept, or when rubbish was', () => {
        const storage = new MemoryStore();
        expect(new WatcherRepository({ storage }).load()).toBeUndefined();
        storage.setItem('site.watcher.standing', '7');
        expect(new WatcherRepository({ storage }).load()).toBeUndefined();
    });
});
