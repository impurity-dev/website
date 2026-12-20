import { describe, expect, it } from 'vitest';
import { MemoryStore } from '#lib/core/data/storage';
import { errandFor } from './errands';
import { Inventory } from './inventory';
import { InventoryRepository } from './inventory-repository';

const inventory = (storage = new MemoryStore()) => new Inventory({ repository: new InventoryRepository({ storage }) });

describe('Inventory', () => {
    it('gives nothing of a district that has no reward', () => {
        expect(inventory().take('nowhere')).toEqual({});
    });

    it('asks for the errand first, naming how far it has come', () => {
        const taking = inventory().take('experience');

        expect(taking.reward).toBeUndefined();
        expect(taking.todo).toContain('0 of');
    });

    it('hands the reward over once the files are read, and only once', () => {
        const held = inventory();
        const errand = errandFor('experience')!;
        held.note(errand.files);

        expect(held.take('experience').reward?.id).toBe('lens');
        expect(held.has('lens')).toBe(true);
        expect(held.take('experience')).toEqual({});
        expect(held.errand('experience')).toBeUndefined();
    });

    it('hands it over on skip, errand or not', () => {
        const held = inventory();

        expect(held.skip('projects')?.id).toBe('map');
        expect(held.skip('projects')).toBeUndefined();
    });

    it('keeps what is held for the visit, and forgets on reset', () => {
        const storage = new MemoryStore();
        inventory(storage).skip('skills');

        expect(inventory(storage).held()).toEqual(['kit']);
        const again = inventory(storage);
        again.reset();
        expect(again.held()).toEqual([]);
        expect(inventory(storage).held()).toEqual([]);
    });
});
