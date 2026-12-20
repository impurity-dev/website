import { describe, expect, it } from 'vitest';
import { Explorer, facing, type Response } from '#lib/kit/explore';
import { ARCADE } from './place';
import { FLOOR, type Floor } from '#lib/visit/arcade/play/arcade-acts';
import { arcadeBlocks } from './interior';
import { ROOM, SPOTS, STANDS, THINGS, thingsAt, type Spot, DOORS, WINDOW } from './room';
import { Material } from '#lib/engine/voxels/town';

/** The arcade, walked about: `hear` types a line and says what it did. */
const floor = () => {
    let last: Response<Spot, Floor> | undefined;
    const f = new Explorer({ def: ARCADE, report: (r) => (last = r) });
    f.start();
    const hear = (line: string) => {
        last = undefined;
        return f.offer({ type: 'input', line }) ? (last as Response<Spot, Floor> | undefined) : undefined;
    };
    return Object.assign(f, { hear });
};

describe('the arcade’s floor', () => {
    it('starts at the doors, and walks to any spot by name, or by a thing at it', () => {
        const f = floor();
        expect(f.path()).toEqual(['arcade:door']);
        expect(f.hear('cd row')).toMatchObject({ walk: 'row' });
        expect(f.spot).toBe('row');
        f.hear('go claw/');
        expect(f.spot).toBe('claw');
        f.hear('cd jukebox');
        expect(f.spot).toBe('booth');
        expect(f.hear('cd nowhere')!.error).toMatch(/nowhere by that name/);
        expect(f.hear('pwd')!.lines).toEqual(['/mnt/street/arcade/booth']);
    });

    it('lists the things at a spot, and the other spots', () => {
        const f = floor();
        f.hear('cd row');
        const listed = f.hear('ls')!.lines.join(' ');
        for (const t of thingsAt('row')) expect(listed).toContain(t.id);
        expect(listed).toMatch(/walk to: door\/.*back\//);
        expect(f.hear('ls counter')!.lines).toContain('bell');
    });

    it('leaves only from the doors: cd .. elsewhere walks back to them first', () => {
        const f = floor();
        f.hear('cd back');
        const first = f.hear('cd ..')!;
        expect(first.way).toBeUndefined();
        expect(f.spot).toBe('door');
        expect(f.hear('cd ..')!.way).toBe('leave');
        const g = floor();
        g.hear('cd claw');
        expect(g.hear('exit')!.way).toBe('leave');
    });

    it('has a look for every spot and thing, and reads what is written only from close by', () => {
        const f = floor();
        for (const spot of SPOTS) expect(f.hear(`look ${spot}`)!.lines[0], spot).toBeTruthy();
        // what only turns up some of the time is looked at once it has (see the verbs)
        for (const thing of THINGS.filter((t) => !t.appears)) {
            const reply = f.hear(`look ${thing.id}`)!;
            expect(reply.error, thing.id).toBeUndefined();
            expect(reply.regard).toBe(thing.id);
        }
        expect(f.hear('cat corkboard')!.error).toMatch(/cd back first/);
        f.hear('cd back');
        expect(f.hear('cat corkboard')!.lines.join(' ')).toMatch(/TOURNAMENT/);
    });

    it('leaves other words to others, and turns the head as a name is typed', () => {
        expect(floor().hear('theme nord')).toBeUndefined();
        expect(facing(ARCADE, 'look jukeb')).toMatchObject({ what: 'arcade:jukebox' });
        expect(facing(ARCADE, 'cd cl')).toMatchObject({ what: 'arcade:claw' });
        expect(facing(ARCADE, 'cd c')).toBeUndefined();
    });

    it('never names what watches, nor says plainly that you are watched', () => {
        const words = THINGS.flatMap((t) => [t.look, ...(t.text ?? [])])
            .join(' ')
            .toLowerCase();
        expect(words).not.toMatch(/watcher|watching you|being watched/);
    });
});

describe('the arcade’s room', () => {
    const blocks = arcadeBlocks();

    it('stands every spot inside the walls, under the ceiling, with nothing in the eyes', () => {
        for (const spot of SPOTS) {
            const [x, , z] = STANDS[spot].feet;
            expect(x).toBeGreaterThan(ROOM.left + 2);
            expect(x).toBeLessThan(ROOM.right - 2);
            expect(z).toBeGreaterThan(ROOM.front + 2);
            expect(z).toBeLessThan(ROOM.back - 2);
            const inTheWay = blocks.filter((b) => Math.hypot(b.at[0] - x, b.at[2] - z) < 1.5 && b.at[1] > 0.5 && b.at[1] < 8.5);
            expect(inTheWay, spot).toEqual([]);
        }
    });

    it('is lit by its cabinets, neon and strips, open to the street at its front', () => {
        const made = (m: number) => blocks.filter((b) => b.material === m).length;
        expect(made(Material.Screen)).toBeGreaterThan(50);
        expect(made(Material.Neon)).toBeGreaterThan(300);
        expect(made(Material.Cool)).toBeGreaterThan(50);
        // the doorway and the window are open: the street itself is seen through them
        const front = blocks.filter((b) => b.at[2] < ROOM.front && b.at[1] > 0);
        const holes = [
            { from: DOORS.x - DOORS.half + 1, to: DOORS.x + DOORS.half - 1, y: 5 },
            { from: WINDOW.from + 1, to: WINDOW.to - 1, y: 5 }
        ];
        for (const { from, to, y } of holes) expect(front.filter((b) => b.at[0] > from && b.at[0] < to && Math.abs(b.at[1] - y) < 2)).toEqual([]);
        // and otherwise closed all round: a wall at every side
        for (const [x, z] of [
            [ROOM.left - 0.375, 20],
            [ROOM.right + 0.375, 20],
            [0, ROOM.back + 0.375],
            [10, ROOM.front - 0.375]
        ])
            expect(blocks.some((b) => Math.abs(b.at[0] - x) < 0.8 && Math.abs(b.at[2] - z) < 0.8 && b.at[1] > 3 && b.at[1] < 4)).toBe(true);
    });
});

describe('the arcade’s own words', () => {
    it('gives tokens for nothing tonight, and the claw takes one a grab', () => {
        const f = floor();
        // refused from afar, and nothing changes
        expect(f.hear('use claw')).toMatchObject({ error: expect.any(String) });
        expect(f.hear('use claw')!.deed).toBeUndefined();
        f.hear('cd change');
        expect(f.hear('take token')!.error).toBeTruthy();
        expect(f.state.tokens).toBe(0);
        expect(f.hear('use changer')).toMatchObject({ gesture: 'work', regard: 'token' });
        expect(f.hear('ls')!.lines.join(' ')).toMatch(/token/);
        expect(f.suggest()).toBe('take token');
        f.hear('use changer');
        expect(f.hear('take token')).toMatchObject({ gesture: 'take' });
        expect(f.state.tokens).toBe(2);
        // the tray is empty again, and nothing more is there to take
        expect(f.state.tray).toBe(0);
        expect(f.hear('ls')!.lines.join(' ')).not.toMatch(/token/);
        expect(f.suggest()).toBeUndefined();
        expect(f.hear('inv')!.lines).toEqual(['you carry:', '  2 tokens']);
        f.hear('cd claw');
        expect(f.suggest()).toBe('use claw');
        // the first grab slips; the next one wins
        expect(f.hear('use claw')!.deed).toEqual({ verb: 'use', thing: 'claw', detail: 0 });
        expect(f.state.chute).toBeUndefined();
        const won = f.hear('use claw')!;
        expect(won.deed).toEqual({ verb: 'use', thing: 'claw', detail: 1 });
        expect(f.state.tokens).toBe(0);
        expect(f.hear('use claw')!.error).toBeTruthy();
        expect(f.state.tokens).toBe(0);
        const prize = f.state.chute!;
        expect(f.hear('look prize')!.lines.join(' ')).toContain(prize);
        f.hear('take prize');
        expect(f.state.carried).toEqual([prize]);
        // carried, it goes where you go
        f.hear('cd door');
        expect(f.hear(`look ${prize}`)!.lines[0]).toBeTruthy();
        expect(f.hear('take prize')!.error).toBeTruthy();
        expect(f.state.carried).toEqual([prize]);
    });

    it('takes a photo, and the strip is carried and read anywhere', () => {
        const f = floor();
        f.hear('cd booth');
        expect(f.hear('take strip')!.error).toBeTruthy();
        expect(f.hear('use booth')!.deed).toEqual({ verb: 'use', thing: 'booth' });
        expect(f.state.slot).toBeTruthy();
        f.hear('take strip');
        f.hear('cd back');
        expect(f.hear('cat strip')).toMatchObject({
            lines: expect.arrayContaining([expect.any(String)])
        });
        expect(f.hear('cat strip')!.error).toBeUndefined();
        expect(f.hear('inv')!.lines).toContain('  a photo strip');
    });

    it('goes from track to track on the jukebox, or to the one asked for, and lists them', () => {
        const f = floor();
        f.hear('cd booth');
        expect(f.hear('cat jukebox')!.lines[0]).toMatch(/^> 1\./);
        expect(f.hear('use jukebox')!.deed).toEqual({ verb: 'use', thing: 'jukebox', detail: 2 });
        expect(f.hear('use jukebox 5')!.deed).toEqual({ verb: 'use', thing: 'jukebox', detail: 5 });
        expect(f.state.track).toBe(5);
        expect(f.hear('use jukebox 9')!.error).toBeTruthy();
        // asked for the one playing: nothing moves
        expect(f.hear('use jukebox 5')!.deed).toBeUndefined();
        expect(f.state.track).toBe(5);
    });

    it('tells the loop to kill, partition, heal or retry, from the gokarts spot, and nothing else', () => {
        const f = floor();
        f.hear('cd gokarts');
        expect(f.spot).toBe('gokarts');
        expect(f.hear('cat track')!.lines.join(' ')).toMatch(/use track kill/);
        for (const [i, word] of ['kill', 'partition', 'heal', 'retry'].entries())
            expect(f.hear(`use track ${word}`)!.deed).toEqual({
                verb: 'use',
                thing: 'track',
                detail: i
            });
        expect(f.hear('use track fly')!.error).toMatch(/say one of/);
        f.hear('cd door');
        expect(f.hear('use track kill')!.error).toMatch(/too far/);
    });

    it('plays the working cabinets for free, and the dead one stays dark', () => {
        const f = floor();
        expect(f.hear('play quorum')!.error).toBeTruthy();
        f.hear('cd row');
        expect(f.hear('play quorum')).toMatchObject({ gesture: 'work', regard: 'quorum' });
        expect(f.hear('use rainline')!.deed).toEqual({ verb: 'play', thing: 'rainline' });
        // the dead one answers, but nothing plays
        expect(f.hear('play deep-stack')).toMatchObject({ deed: undefined, error: undefined });
        expect(f.hear('play bell')!.error).toBeTruthy();
    });

    it('has an answer for using or taking anything, never a blank', () => {
        const f = floor();
        for (const thing of THINGS.filter((t) => !t.appears && !t.hidden)) {
            f.hear(`cd ${thing.spot}`);
            for (const verb of ['use', 'take']) {
                const reply = f.hear(`${verb} ${thing.id}`)!;
                expect(reply.lines.length + (reply.error ? 1 : 0), `${verb} ${thing.id}`).toBeGreaterThan(0);
                expect(reply.error ?? '', `${verb} ${thing.id}`).not.toMatch(/nothing called that/);
            }
        }
    });

    it('keeps a note out of sight that only ls -a finds', () => {
        const f = floor();
        f.hear('cd back');
        expect(f.hear('ls')!.lines.join(' ')).not.toContain('.note');
        expect(f.hear('ls -a')!.lines.join(' ')).toContain('.note');
        expect(f.hear('cat .note')!.lines.join(' ')).toMatch(/ls -a/);
        // a game note from a friend, never about the owner
        expect(f.hear('cat .note')!.lines.join(' ')).not.toMatch(/resume|résumé|career/i);
    });

    it('offers what each thing is for when it is looked at', () => {
        expect(THINGS.find((t) => t.id === 'changer')!.verb).toBe('use');
        expect(THINGS.find((t) => t.id === 'quorum')!.verb).toBe('play');
        expect(THINGS.find((t) => t.id === 'scores')!.verb).toBe('cat');
        expect(facing(ARCADE, 'use changer')).toMatchObject({ what: 'arcade:changer' });
        expect(facing(ARCADE, 'use chang')).toBeUndefined();
        expect(facing(ARCADE, 'use jukebox 3')).toMatchObject({ what: 'arcade:jukebox' });
        expect(facing(ARCADE, 'look .no')).toBeUndefined();
    });

    it('starts over for a new visit', () => {
        const f = floor();
        f.hear('cd change');
        f.hear('use changer');
        f.stop();
        f.start();
        expect(f.state).toEqual(FLOOR);
    });
});
