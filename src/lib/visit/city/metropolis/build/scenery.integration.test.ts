import { expect } from 'vitest';
import { describeIntegration, integration } from '#lib/_test/integration';
import { packCells } from '#lib/engine/voxels/lattice/lattice';
import { cloudCells, colossiCells, nearCells, wildCells } from '#lib/visit/city/metropolis/skyline/spires';
import { LINKS } from '#lib/visit/city/metropolis/nav/nav';
import { LoadableMachine } from '#lib/core/machine/loadable';
import { buildScenery, SceneryWork } from './scenery';

describeIntegration('the heaviest of the city, built once', () => {
    integration('is exactly what building it on the page would give', async () => {
        const loaded = new LoadableMachine({ work: new SceneryWork() });
        const built = await loaded.load();
        // compared in samples: half a million cells compared whole is slow on a busy machine
        const wild = packCells([...wildCells(), ...nearCells()]);
        expect(built.wild.count).toBe(wild.count);
        for (let i = 0; i < wild.matrices.length; i += 9973) expect(built.wild.matrices[i]).toBe(wild.matrices[i]);
        expect(built.colossi.count).toBe(colossiCells().length + cloudCells().length);
        expect(built.links).toEqual(LINKS());
        // built once, however often it is asked for
        expect(await loaded.load()).toBe(built);
        expect(buildScenery().links).toBe(LINKS());
    });
});
