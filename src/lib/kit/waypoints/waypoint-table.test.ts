import { describe, expect, it } from 'vitest';
import { groundOf, Layout, type Table } from './waypoint-table';

const table: Table<'door' | 'desk' | 'roof'> = {
    waypoints: {
        door: { at: [0, 0, 0], look: [0, 1, 5] },
        desk: { at: [5, 0, 0], look: [5, 1, 5], names: ['Writing Desk'] },
        roof: { at: [5, 9, 0], look: [5, 9, 5] }
    },
    ways: [
        { from: 'door', to: 'desk' },
        { from: 'desk', to: 'roof', via: [[5, 4, 0]] }
    ]
};

describe('layout', () => {
    it('lists its waypoints, and knows which are there', () => {
        const around = new Layout({ table });

        expect(around.ids).toEqual(['door', 'desk', 'roof']);
        expect(around.has('desk')).toBe(true);
        expect(around.has('moon')).toBe(false);
    });

    it('finds a waypoint by id or by any of its names, ignoring case and spacing', () => {
        const around = new Layout({ table });

        expect(around.find('roof')).toBe('roof');
        expect(around.find('  writing DESK ')).toBe('desk');
        expect(around.find('cellar')).toBeUndefined();
    });

    it('throws for a way to a waypoint that is not in the table', () => {
        expect(() => new Layout({ table: { ...table, ways: [{ from: 'door', to: 'moon' }] } })).toThrow("'moon'");
    });
});

describe('groundOf', () => {
    it('hands a traveller the layout, its name, where it starts and how fast it goes', () => {
        const around = new Layout({ table });
        const speeds = { walk: 1 } as never;
        const ground = groundOf(around, { id: 'tyler', start: 'door', speeds });

        expect(ground).toMatchObject({ id: 'tyler', start: 'door', speeds });
        expect(ground.find('desk')).toBe('desk');
        expect(ground.navMesh).toBe(around.navMesh);
    });
});
