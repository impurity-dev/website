import { describe, expect, it } from 'vitest';
import { Explorer, facing, type Response } from '#lib/kit/explore';
import { LOOKS, SPOTS, STREET, type Spot } from './roam';
import type { Fed } from '#lib/visit/street/buildings/stall-menus';
import { ahead, BUOY, groundCells, wreckCells } from '#lib/visit/later/approach';
import { LOOK_AT, standAt } from '#lib/visit/street/buildings/stands';
import { streetBlocks, ROAD, STREET_FRAME } from '#lib/visit/street/street';
import { Material } from '#lib/engine/voxels/town';
import { seededRandom } from '#lib/_test/random';
import { Kind } from '#lib/engine/voxels/lattice/lattice';
import { STATIONS } from '#lib/visit/later/approach';
import { describeIntegration, integration } from '#lib/_test/integration';

/** The street, wandered: `hear` types a line and says what it did (nothing: not the street's). */
const out = () => {
    let last: Response<Spot, Fed> | undefined;
    const street = new Explorer({ def: STREET, report: (r) => (last = r) });
    street.start();
    const hear = (line: string) => {
        last = undefined;
        return street.offer({ type: 'input', line }) ? (last as Response<Spot> | undefined) : undefined;
    };
    return { street, hear };
};

describe('the street', () => {
    it('lists what can be made out, and where you are', () => {
        const { hear } = out();
        expect(hear('ls')!.lines.join(' ')).toMatch(/jack\.log.*stall\/.*door\/.*vending.*shutter.*FOUR NINES.*no other way out/);
        expect(hear('pwd')!.lines).toEqual(['/mnt/street/mouth']);
    });

    it('goes into the arcade by its full path, from anywhere on the street', () => {
        const { street, hear } = out();
        expect(hear('cd /mnt/street/arcade')).toMatchObject({ walk: 'door' });
        expect(hear('cd /mnt/street/arcade/booth')).toMatchObject({ way: 'enter' });
        expect(street.spot).toBe('door');
    });

    it('is walked about with cd, and each place has something to read when you are at it', () => {
        const { street, hear } = out();
        expect(hear('cat menu.txt')).toMatchObject({ error: expect.stringMatching(/cd stall/) });
        expect(hear('cd stall')).toMatchObject({ walk: 'stall' });
        expect(street.spot).toBe('stall');
        expect(hear('cat menu.txt')!.lines.join(' ')).toMatch(/NOODLES/);
        expect(hear('go arcade/')).toMatchObject({ walk: 'door' });
        expect(street.spot).toBe('door');
        expect(hear('cat door/hours.txt')!.lines.join(' ')).toMatch(/ALWAYS OPEN/);
        hear('cd ..');
        expect(street.path()).toEqual(['street:mouth']);
    });

    it('has an espresso bar to walk to, by any of its names, with a card to read there', () => {
        const { street, hear } = out();
        expect(hear('cat espresso.txt')).toMatchObject({
            error: expect.stringMatching(/cd cafe/)
        });
        for (const name of ['cafe', 'coffee', 'espresso']) {
            hear('cd mouth');
            expect(hear(`cd ${name}`), name).toMatchObject({ walk: 'cafe' });
        }
        expect(street.spot).toBe('cafe');
        expect(hear('cat espresso.txt')!.lines.join(' ')).toMatch(/CAFFÈ NOTTURNO/);
    });

    it('has alleys to look into, with something to read, but never leads you to them', () => {
        const { street, hear } = out();
        expect(hear('cd alley')).toMatchObject({ walk: 'alley' });
        expect(hear('cat wall.txt')!.lines.join(' ')).toMatch(/NO NAMES/);
        expect(hear('cd backalley')).toMatchObject({ walk: 'backalley' });
        expect(hear('cat notice.txt')!.lines.join(' ')).toMatch(/knock twice/);
        const fresh = out();
        for (let i = 0; i < 12; i++) {
            const line = fresh.street.suggest()!;
            expect(line).not.toMatch(/alley/);
            if (fresh.hear(line)?.way === 'enter') break;
        }
        expect(street.spot).toBe('backalley');
    });

    it('lets you into the arcade once you are at its doors, and not before', () => {
        const { street, hear } = out();
        const walked = hear('cd arcade')!;
        expect(walked.way).toBeUndefined();
        expect(walked.lines.join(' ')).toMatch(/cd arcade again/);
        expect(street.spot).toBe('door');
        expect(hear('cd arcade')).toMatchObject({ way: 'enter' });
    });

    it('has a line for every thing that can be looked at, and turns the head to it', () => {
        const { hear } = out();
        for (const thing of LOOKS) {
            const reply = hear(`look ${thing}`)!;
            expect(reply.error, thing).toBeUndefined();
            expect(reply.regard).toBe(thing);
        }
        expect(hear('look tower')!.regard).toBe('eye');
        // a file turns the head to where it is
        expect(hear('look menu.txt')!.regard).toBe('stall');
    });

    it('offers no way out of the street, however it is asked', () => {
        for (const line of ['cd about', 'cd /skills', 'go gates', 'cd ~/projects', 'go tower', 'cd out']) {
            const { street, hear } = out();
            const reply = hear(line)!;
            expect(reply.error, line).toMatch(/no route.*shut.*skip/);
            expect(reply.regard).toBe('shutter');
            expect(street.spot).toBe('mouth');
        }
    });

    it('counts the ways out tried, and never lets you out by any of them', () => {
        const { street, hear } = out();
        for (const line of ['cd stall', 'cat menu.txt', 'cd mouth', 'cd about', 'cd about', 'look tower']) expect(hear(line)!.way, line).toBeUndefined();
        expect(street.done.refused).toBe(2);
    });

    it('leads to the arcade by taking what is suggested', () => {
        const { street, hear } = out();
        let entered = false;
        for (let i = 0; i < 12 && !entered; i++) entered = hear(street.suggest()!)?.way === 'enter';
        expect(entered).toBe(true);
    });

    it('leaves other words to others, and turns the head as a name is typed', () => {
        expect(out().hear('theme nord')).toBeUndefined();
        expect(out().hear('mount /dev/causeway')).toBeUndefined();
        expect(facing(STREET, 'look lant')).toMatchObject({ what: 'street:lanterns' });
        expect(facing(STREET, 'cat menu')).toMatchObject({ what: 'street:stall' });
        expect(facing(STREET, 'cd s')).toBeUndefined();
    });

    it('has a stand for every place, in the street, and a point to look at for everything', () => {
        for (const spot of SPOTS) {
            const [, y] = standAt(spot).position;
            expect(y).toBeGreaterThanOrEqual(7);
        }
        for (const look of LOOKS) expect(LOOK_AT[look], look).toBeDefined();
        expect(LOOK_AT.eye[1]).toBeGreaterThan(200);
    });
});

describe('typing out there', () => {
    it('turns the head toward what is being named, more surely as it is spelt', () => {
        expect(facing(STREET, 'cd st')).toMatchObject({ what: 'street:stall' });
        expect(facing(STREET, 'look eye')).toEqual({ what: 'street:eye', strength: 1 });
        expect(facing(STREET, 'cd ar')).toMatchObject({ what: 'street:arcade' });
        expect(facing(STREET, 'look ve')!.strength).toBeLessThan(1);
        expect(facing(STREET, 'cd nowhere')).toBeUndefined();
        expect(facing(STREET, 'ls')).toBeUndefined();
    });
});

describe('what there is out on the water', () => {
    const near = (at: number[], reach: number) => [...wreckCells(seededRandom(2)), ...groundCells()].filter((c) => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) < reach);

    it('stands in the lattice you are drawn in: a buoy, and each wreck', () => {
        for (const at of [BUOY, ahead(1), ahead(2), ahead(3)]) expect(near(at, 14).length, String(at)).toBeGreaterThan(20);
        // its lamp is a lit cell at the top of the mast, not a door's film with no door's colour
        const top = near(BUOY, 6).filter((c) => c.at[1] > 18);
        expect(top.map((c) => c.kind)).toContain(Kind.Road);
    });

    it('is stood at on the approach with the wreck close before you and the city beyond it', () => {
        for (const i of [1, 2, 3]) {
            const { position } = STATIONS[i];
            const wreck = Math.hypot(ahead(i)[0] - position[0], ahead(i)[2] - position[2]);
            expect(wreck).toBeGreaterThan(8);
            expect(wreck).toBeLessThan(20);
            // ground underfoot, and nothing in the eyes
            expect(near(position, 6).filter((c) => c.at[1] > 6)).toEqual([]);
        }
    });
});

describeIntegration('where you arrive', () => {
    integration('is the road at the shut end of the street: no platform, the road under your feet', () => {
        const [x, y, z] = standAt('mouth').position;
        const road = streetBlocks()
            .filter((b) => b.material === Material.Asphalt || b.material === Material.Paint)
            .map((b) => STREET_FRAME.at(b.at));
        const under = road.filter((at) => Math.hypot(at[0] - x, at[2] - z) < 1);
        expect(under.length).toBeGreaterThan(0);
        // the eyes a person's height over the road's top
        expect(y - ROAD).toBeGreaterThan(5);
        expect(y - ROAD).toBeLessThan(9);
        // and nothing of ours is drawn there: the green ground starts far out on the water
        const ours = [...wreckCells(seededRandom(2)), ...groundCells()].filter((c) => c.kind === Kind.Road && Math.hypot(c.at[0] - x, c.at[2] - z) < 60);
        expect(ours).toEqual([]);
    });
});
