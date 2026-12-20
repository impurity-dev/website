import { describe, expect, it } from 'vitest';
import { MemoryStore } from '#lib/core/data/storage';
import { InventoryRepository } from './inventory-repository';

describe('InventoryRepository', () => {
    it('keeps what is held and what is read, apart', () => {
        const storage = new MemoryStore();
        const repository = new InventoryRepository({ storage });
        repository.saveHeld(['lens']);
        repository.saveRead(['/a', '/b']);
        expect(new InventoryRepository({ storage }).held()).toEqual(['lens']);
        expect(new InventoryRepository({ storage }).read()).toEqual(['/a', '/b']);
    });

    it('gives nothing for rubbish, and drops what is not text', () => {
        const storage = new MemoryStore();
        storage.setItem('site.inventory.held', '{"a":1}');
        storage.setItem('site.inventory.read', '["/a", 3, null]');
        const repository = new InventoryRepository({ storage });
        expect(repository.held()).toEqual([]);
        expect(repository.read()).toEqual(['/a']);
    });
});
