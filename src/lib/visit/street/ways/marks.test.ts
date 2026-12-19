import { describe, expect, it } from 'vitest';
import { Material } from '#lib/engine/voxels/town';
import { lightOf, marksAt, NEAREST_TOWER } from './marks';
import { LOOK_AT } from '#lib/visit/street/buildings/stands';
import { ARCADE, DOME, SIGNS, streetBlocks } from '#lib/visit/street/street';
import { integration } from '#lib/_test/integration';

const sign = (id: string) => SIGNS.find((s) => s.id === id)!;

describe('what the opening does to the street', () => {
    it('leaves it untouched while you wander it and play in the arcade', () => {
        for (const beat of [undefined, 'roam', 'arcade']) expect(Object.values(marksAt(beat)).some(Boolean)).toBe(false);
    });

    it('shuts the doors and turns the camera on the way out, then dims a sign as it stirs, and keeps them', () => {
        expect(marksAt('leave')).toMatchObject({ shut: true, watched: true, stirred: false });
        for (const beat of ['stir', 'notice', 'seen', 'chase1', 'cliff', 'through', 'safe']) expect(marksAt(beat)).toMatchObject({ shut: true, watched: true, stirred: true });
    });

    it('gutters the arcade’s own signs once its doors shut, steadily', () => {
        const shut = marksAt('leave');
        expect(lightOf(sign('nines'), marksAt('arcade'), 0).lit).toBe(1);
        const name = lightOf(sign('nines'), shut, 0);
        expect(name.lit).toBeLessThan(0.5);
        expect(name.flicker).toBeUndefined();
        expect(lightOf(sign('nines-jp'), shut, 0).flicker).toBeUndefined();
        expect(lightOf(sign('open'), shut, 0).lit).toBeLessThan(name.lit);
        // nothing else gutters
        expect(lightOf(sign('ramen'), shut, 0).lit).toBe(1);
    });

    it('lights 見 a little wrong once the camera has turned: steady, never flickering', () => {
        expect(lightOf(sign('see'), marksAt('arcade'), 0)).toMatchObject({
            flicker: 'odd',
            wrong: false
        });
        expect(lightOf(sign('see'), marksAt('leave'), 0)).toMatchObject({
            flicker: undefined,
            wrong: true
        });
    });

    it('dims the sign nearest the tower toward red when something stirs, and only that one', () => {
        const tower = LOOK_AT.eye;
        const far = (id: string) => Math.hypot(...sign(id).at.map((v, i) => v - tower[i]));
        for (const other of SIGNS) expect(far(NEAREST_TOWER)).toBeLessThanOrEqual(far(other.id));
        expect(lightOf(sign(NEAREST_TOWER), marksAt('leave'), 0).anger).toBe(0);
        const dimmed = lightOf(sign(NEAREST_TOWER), marksAt('stir'), 0);
        expect(dimmed.anger).toBeGreaterThan(0.5);
        expect(dimmed.lit).toBeLessThan(1);
        expect(dimmed.flicker).toBeUndefined();
        const others = SIGNS.filter((s) => s.id !== NEAREST_TOWER);
        for (const other of others) expect(lightOf(other, marksAt('stir'), 0).anger).toBe(0);
    });

    it('holds every sign steady once the change has reached it', () => {
        for (const s of SIGNS) {
            expect(lightOf(s, marksAt('roam'), 0).flicker).toBe(s.flicker);
            expect(lightOf(s, marksAt('notice'), 0.3).flicker).toBeUndefined();
        }
    });

    integration('builds a camera over the arcade’s doors with a lens each way', () => {
        const blocks = streetBlocks();
        const away = blocks.filter((b) => b.material === Material.LensAway);
        const toward = blocks.filter((b) => b.material === Material.LensToward);
        expect(away.length).toBeGreaterThan(0);
        expect(toward.length).toBe(away.length);
        // the lens that turns to you faces down the street; the other across it
        for (const b of toward) expect(b.at[2]).toBeLessThan(DOME.s);
        for (const b of away) expect(b.at[0]).toBeLessThan(DOME.u);
        expect(DOME.y).toBeGreaterThan(ARCADE.door.high);
    });
});
