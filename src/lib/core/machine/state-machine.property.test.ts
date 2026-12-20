import { describe, expect } from 'vitest';
import { fc, property } from '#lib/_test/property';
import { TestMachine } from '#lib/_test/states';
import { InvalidTransition, StateMachine, parsePath, pathOf } from './state-machine';

const NAME = fc.stringMatching(/^[a-z][a-z0-9_-]{0,7}$/);

/** A machine of `size` states whose allowed moves are given by `edges[from][to]`. */
const graphOf = (size: number, edges: boolean[][], log: string[] = []) => {
    const names = Array.from({ length: size }, (_, i) => `s${i}`);
    const states = Object.fromEntries(
        names.map((name, from) => [
            name,
            {
                to: names.filter((_, to) => edges[from]?.[to]),
                enter: () => void log.push(`enter ${name}`),
                exit: () => void log.push(`exit ${name}`)
            }
        ])
    );
    const machine = new TestMachine<string, { type: string }>({ id: 'm', initial: 's0', states });
    return { machine, names, log };
};

const GRAPH = fc.integer({ min: 1, max: 6 }).chain((size) =>
    fc.record({
        size: fc.constant(size),
        edges: fc.array(fc.array(fc.boolean(), { minLength: size, maxLength: size }), {
            minLength: size,
            maxLength: size
        }),
        moves: fc.array(fc.integer({ min: 0, max: size - 1 }), { maxLength: 30 })
    })
);

describe('Machine, for any graph and any moves', () => {
    property('always rests in a declared state, and a refused move changes nothing', [GRAPH], ({ size, edges, moves }) => {
        const { machine, names, log } = graphOf(size, edges);
        const heard: string[] = [];
        machine.onChange(({ from, to }) => heard.push(`${from}>${to}`));
        machine.start();
        for (const move of moves) {
            const [from, to] = [machine.state, names[move]];
            const allowed = machine.can(to);
            const [logged, listened] = [log.length, heard.length];
            if (allowed) {
                machine.go(to);
                expect(machine.state).toBe(to);
                expect(heard.at(-1)).toBe(`${from}>${to}`);
            } else {
                expect(() => machine.go(to)).toThrow(InvalidTransition);
                expect(machine.state).toBe(from);
                expect(log).toHaveLength(logged);
                expect(heard).toHaveLength(listened);
            }
            expect(names).toContain(machine.state);
            expect(machine.running).toBe(true);
            // the machine can still be used after a refusal
            expect(machine.is(machine.state)).toBe(true);
        }
    });

    property('enters and exits in pairs, whatever the moves', [GRAPH], ({ size, edges, moves }) => {
        const { machine, names, log } = graphOf(size, edges);
        machine.start();
        for (const move of moves) if (machine.can(names[move])) machine.go(names[move]);
        machine.stop();
        const inside = log.filter((line) => line.startsWith('enter')).length;
        const outside = log.filter((line) => line.startsWith('exit')).length;
        expect(inside).toBe(outside);
        // strictly alternating: never two enters, or two exits, in a row
        log.forEach((line, i) => i && expect(line.split(' ')[0]).not.toBe(log[i - 1].split(' ')[0]));
        expect(machine.state).toBe('s0');
    });
});

describe('Machine runs to completion', () => {
    property('a move asked for inside a hook waits until the move being made is done', [fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 8 })], (plan) => {
        const log: string[] = [];
        const all = [0, 1, 2, 3].map((i) => `s${i}`);
        let at = 0;
        const states = Object.fromEntries(
            all.map((name) => [
                name,
                {
                    to: all,
                    enter: () => {
                        log.push(`enter ${name}`);
                        // the next move is asked for from inside this one
                        if (at < plan.length) machine.go(all[plan[at++]]);
                        log.push(`entered ${name}`);
                    },
                    exit: () => void log.push(`exit ${name}`)
                }
            ])
        );
        const machine = new TestMachine<string, never>({ id: 'm', initial: 's0', states });
        machine.start();
        at = 0;
        log.length = 0;
        machine.go(all[plan[at++]]);
        // every enter finished (`entered`) before the next exit began
        log.forEach((line, i) => {
            if (line.startsWith('enter ')) expect(log[i + 1]).toBe(`entered ${line.slice(6)}`);
        });
        expect(machine.state).toBe(all[plan.at(-1)!]);
    });

    property('an event sent from a handler is handled after that handler returns', [fc.array(fc.constantFrom('a', 'b', 'c'), { minLength: 1, maxLength: 6 })], (kinds) => {
        const log: string[] = [];
        const machine: StateMachine<'on', { type: string }> = new TestMachine({
            id: 'm',
            initial: 'on',
            states: {
                on: {
                    to: ['on'],
                    on: {
                        a: () => void (log.push('a'), machine.send({ type: 'b' }), log.push('a done')),
                        b: () => void log.push('b'),
                        c: () => void log.push('c')
                    }
                }
            }
        });
        machine.start();
        for (const type of kinds) machine.send({ type });
        // whenever `a` runs, its own `done` comes before the `b` it raised
        log.forEach((line, i) => {
            if (line === 'a') expect(log.slice(i, i + 3)).toEqual(['a', 'a done', 'b']);
        });
        expect(log.filter((l) => l === 'b')).toHaveLength(kinds.filter((k) => k === 'a' || k === 'b').length);
    });
});

describe('state paths', () => {
    property('read back as the pairs they were made from', [fc.array(fc.tuple(NAME, NAME), { maxLength: 6 })], (pairs) => {
        fc.pre(pairs.length > 0);
        const path = pathOf(pairs.flat());
        expect(parsePath(path)).toEqual(pairs.map(([machine, state]) => ({ machine, state })));
        expect(pathOf(parsePath(path).flatMap(({ machine, state }) => [machine, state]))).toBe(path);
    });

    property('an odd number of words is refused', [fc.array(NAME, { minLength: 1, maxLength: 7 })], (words) => {
        fc.pre(words.length % 2 === 1);
        expect(() => parsePath(pathOf(words))).toThrow('not a state path');
    });
});
