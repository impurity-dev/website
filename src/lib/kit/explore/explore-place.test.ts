import { describe, expect, it } from 'vitest';
import { Explorer } from './explorer';
import { facing, freshVisit, respond, type PlaceDef, type Response } from './explore-place';

type Spot = 'hall' | 'desk' | 'gate';

/** A small place to try the rules on: a hall, a desk with a note, a gate out. */
const HALL: PlaceDef<Spot> = {
    id: 'hall',
    root: '/mnt/hall',
    spots: ['hall', 'desk', 'gate'],
    start: 'hall',
    called: { gate: 'the gate' },
    views: { hall: 'a long hall.', desk: 'a desk.', gate: 'an iron gate.' },
    things: [
        { id: 'note.txt', spot: 'desk', aim: 'desk', look: 'a note.', text: ['meet at noon'] },
        { id: 'lamp', spot: 'desk', look: 'a lamp.' },
        { id: 'moon', names: ['sky'], look: 'the moon.' }
    ],
    aliases: { '..': 'hall' },
    ways: [{ words: ['out'], from: 'gate', to: 'leave', line: 'you go out.', near: 'cd out leaves.' }],
    quit: { words: ['exit'], line: 'you go out.' },
    shut: { test: /^city$/, error: 'no route.', aim: 'moon' },
    help: ['help yourself'],
    notes: ['it is late.'],
    firstVisit: (spot, count) => `first time ${count}: ${spot}`
};

const at = (here: Spot, line: string, visit = freshVisit<Spot>()) => respond(HALL, here, visit, line);

describe('a place to explore', () => {
    it('leaves the machine’s own paths to the shell: they are not the place’s', () => {
        for (const line of ['ls /home', 'cat ~tyler/about/profile.txt', 'ls /home/tyler', 'grep x /etc']) expect(at('hall', line), line).toBeUndefined();
        // its own spots, and paths of its own, it answers
        expect(at('hall', 'ls')).toBeDefined();
        expect(at('hall', `ls ${HALL.root}`)).toBeDefined();
    });

    it('answers to its full paths in the machine’s tree, as pwd gives them', () => {
        expect(at('hall', 'cd /mnt/hall/desk/')).toMatchObject({ walk: 'desk' });
        expect(at('desk', 'cd /mnt/hall')).toMatchObject({ walk: 'hall' });
        expect(at('desk', 'cat /mnt/hall/desk/note.txt')!.lines).toEqual(['meet at noon']);
        expect(at('desk', 'ls /mnt/hall')!.lines).toEqual(at('desk', 'ls')!.lines);
        expect(at('hall', 'ls /mnt')!.lines).toEqual(['hall/']);
    });

    it('leaves words it has no use for to whoever asked', () => {
        expect(at('hall', 'theme nord')).toBeUndefined();
        expect(at('hall', 'mount /dev/x')).toBeUndefined();
    });

    it('walks to spots by name, by another word for them, or by what is at them', () => {
        expect(at('hall', 'cd desk')).toMatchObject({ walk: 'desk' });
        expect(at('desk', 'cd ..')).toMatchObject({ walk: 'hall' });
        expect(at('hall', 'go lamp')).toMatchObject({ walk: 'desk' });
        expect(at('hall', 'cd ./desk/')).toMatchObject({ walk: 'desk' });
        expect(at('desk', 'cd')).toMatchObject({ walk: 'hall' });
        const there = at('hall', 'cd hall')!;
        expect(there.walk).toBeUndefined();
        expect(there.regard).toBe('hall');
        expect(at('hall', 'cd nowhere')!.error).toMatch(/nowhere by that name/);
    });

    it('says something the first time each spot is reached, and remembers it was', () => {
        const first = at('hall', 'cd desk')!;
        expect(first.lines).toContain('first time 1: desk');
        const again = at('hall', 'cd desk', first.visit)!;
        expect(again.lines.join(' ')).not.toMatch(/first time/);
        expect(at('desk', 'cd gate', first.visit)!.lines).toContain('first time 2: gate');
    });

    it('leaves only from where the way starts, walking you there first', () => {
        const walked = at('hall', 'cd out')!;
        expect(walked.walk).toBe('gate');
        expect(walked.way).toBeUndefined();
        expect(walked.lines).toContain('cd out leaves.');
        expect(at('gate', 'cd out')).toMatchObject({ way: 'leave', lines: ['you go out.'] });
        expect(at('desk', 'exit')).toMatchObject({ way: 'leave' });
    });

    it('turns somewhere shut away, and counts the tries', () => {
        const tried = at('hall', 'cd city')!;
        expect(tried).toMatchObject({ error: 'no route.', regard: 'moon' });
        expect(tried.walk).toBeUndefined();
        expect(tried.visit.refused).toBe(1);
    });

    it('looks at things, spots and around; reads only from close by', () => {
        expect(at('hall', 'look sky')).toMatchObject({ lines: ['the moon.'], regard: 'moon' });
        expect(at('hall', 'look desk')).toMatchObject({ lines: ['a desk.'], regard: 'desk' });
        expect(at('hall', 'look')).toMatchObject({ lines: ['a long hall.'], gesture: 'sweep' });
        expect(at('hall', 'cat note.txt')!.error).toMatch(/cd desk first/);
        expect(at('hall', 'cat moon')!.error).toMatch(/nothing is written/);
        const read = at('desk', 'cat desk/note.txt')!;
        expect(read).toMatchObject({ lines: ['meet at noon'], regard: 'desk' });
        expect(read.visit.read).toEqual(['note.txt']);
    });

    it('lists what is here, where to walk, what to look at, and its notes', () => {
        const here = at('desk', 'ls')!;
        expect(here.lines).toEqual(['here: note.txt  lamp', 'walk to: hall/  gate/', 'look at: moon', 'it is late.']);
        expect(here).toMatchObject({ gesture: 'sweep', visit: { listed: true } });
        expect(at('hall', 'ls desk')!.lines).toEqual(['note.txt', 'lamp']);
        expect(at('hall', 'ls nowhere')!.error).toMatch(/no such spot/);
        expect(at('gate', 'pwd')!.lines).toEqual(['/mnt/hall/gate']);
    });

    it('turns the head to what a half-typed line can only be about', () => {
        expect(facing(HALL, 'look la')).toMatchObject({ what: 'hall:lamp' });
        expect(facing(HALL, 'cat note')).toMatchObject({ what: 'hall:desk' });
        expect(facing(HALL, 'look sk')).toMatchObject({ what: 'hall:moon' });
        expect(facing(HALL, 'look l')!.strength).toBeLessThan(facing(HALL, 'look lamp')!.strength);
        expect(facing(HALL, 'cd ')).toBeUndefined();
    });
});

describe('an explorer', () => {
    const explorer = () => {
        const heard: Response<Spot>[] = [];
        const e = new Explorer({ def: HALL, report: (r) => heard.push(r) });
        return { e, heard };
    };

    it('is a machine with a state per spot, walked between by what is typed', () => {
        const { e, heard } = explorer();
        expect(e.offer({ type: 'input', line: 'ls' })).toBe(false);
        e.start();
        expect(e.path()).toEqual(['hall:hall']);
        expect(e.offer({ type: 'input', line: 'cd desk' })).toBe(true);
        expect(e.path()).toEqual(['hall:desk']);
        expect(heard.at(-1)).toMatchObject({ walk: 'desk' });
        expect(e.machine.graph().desk).toEqual(['hall', 'gate']);
    });

    it('takes only its own words, and nothing that is not typed', () => {
        const { e, heard } = explorer();
        e.start();
        expect(e.offer({ type: 'input', line: 'theme nord' })).toBe(false);
        expect(e.offer({ type: 'tick' })).toBe(false);
        expect(heard).toEqual([]);
    });

    it('forgets what was done when it starts again', () => {
        const { e } = explorer();
        e.start();
        e.offer({ type: 'input', line: 'cd desk' });
        expect(e.done.visited).toEqual(['desk']);
        e.stop();
        e.start();
        expect(e.done.visited).toEqual([]);
        expect(e.spot).toBe('hall');
    });
});

describe('a place with state and words of its own', () => {
    type Lamp = { lit: boolean };
    const ROOM: PlaceDef<'in', Lamp> = {
        id: 'room',
        root: '/mnt/room',
        spots: ['in'],
        start: 'in',
        views: { in: 'a room.' },
        things: [
            { id: 'lamp', spot: 'in', look: 'a lamp.' },
            { id: 'glow', spot: 'in', look: 'a glow.', appears: true },
            { id: '.dust', spot: 'in', look: 'dust.', hidden: true }
        ],
        help: [],
        initial: { lit: false },
        acts: {
            use: ({ state, thing }) =>
                thing?.id === 'lamp'
                    ? {
                          lines: ['click.'],
                          state: { lit: !state.lit },
                          deed: { verb: 'use', thing: 'lamp' }
                      }
                    : { lines: [], error: 'nothing to use.' }
        },
        present: (state, id) => id !== 'glow' || state.lit,
        describe: (state, id) => (id === 'lamp' && state.lit ? ['a lamp, lit.'] : undefined)
    };

    it('keeps its state, changed only by its own words', () => {
        const lit = respond(ROOM, 'in', freshVisit(), 'use lamp')!;
        expect(lit).toMatchObject({ state: { lit: true }, deed: { verb: 'use', thing: 'lamp' } });
        expect(respond(ROOM, 'in', freshVisit(), 'look lamp', lit.state)!.lines).toEqual(['a lamp, lit.']);
        expect(respond(ROOM, 'in', freshVisit(), 'use glow')!.error).toBe('nothing to use.');
    });

    it('shows what comes and goes only while it is there, and what is hidden only to ls -a', () => {
        const dark = respond(ROOM, 'in', freshVisit(), 'ls')!.lines.join(' ');
        expect(dark).not.toMatch(/glow|dust/);
        expect(respond(ROOM, 'in', freshVisit(), 'look glow')!.error).toBeDefined();
        const lit = { lit: true };
        expect(respond(ROOM, 'in', freshVisit(), 'ls', lit)!.lines.join(' ')).toMatch(/glow/);
        expect(respond(ROOM, 'in', freshVisit(), 'ls -a')!.lines.join(' ')).toMatch(/\.dust/);
    });

    it('is kept by its explorer, from start to start', () => {
        const e = new Explorer({ def: ROOM, report: () => {} });
        e.start();
        e.offer({ type: 'input', line: 'use lamp' });
        expect(e.state).toEqual({ lit: true });
        e.stop();
        e.start();
        expect(e.state).toEqual({ lit: false });
    });
});
