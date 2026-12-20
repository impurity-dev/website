import { describe, expect, it } from 'vitest';
import { LogViewer, PEEK, peekFor } from './log-view';

const log = () => {
    const l = new LogViewer();
    l.start();
    return l;
};
const short = { type: 'said', lines: 1, error: false } as const;
const long = { type: 'said', lines: PEEK.lines + 1, error: false } as const;

describe('how much of the log is on show', () => {
    it('starts folded, and a short answer only peeks, for a while', () => {
        const l = log();
        expect(l.view).toBe('folded');
        l.send(short);
        expect(l.view).toBe('peeking');
        expect(l.stay).toBe(peekFor(1, false));
        // more to read, longer to read it
        expect(peekFor(3, false)).toBeGreaterThan(peekFor(1, false));
        expect(peekFor(9, false)).toBe(peekFor(PEEK.lines, false));
        l.send({ type: 'expire' });
        expect(l.view).toBe('folded');
    });

    it('peeks every error, and leaves it up a little longer', () => {
        const l = log();
        l.send({ type: 'said', lines: 1, error: true });
        expect(l.view).toBe('peeking');
        expect(l.stay).toBeGreaterThan(peekFor(1, false));
    });

    it('opens for a long answer, and says nothing for no answer at all', () => {
        const l = log();
        l.send({ type: 'said', lines: 0, error: false });
        expect(l.view).toBe('folded');
        l.send(long);
        expect(l.view).toBe('open');
        // open is open: more answers are read there
        l.send(short);
        expect(l.view).toBe('open');
    });

    it('gets out of the way when something happens in the world, unless the visitor opened it', () => {
        const l = log();
        l.send(short);
        l.send({ type: 'acted' });
        expect(l.view).toBe('folded');
        l.send(long);
        l.send({ type: 'acted' });
        expect(l.view).toBe('folded');
        l.send({ type: 'toggle' });
        expect(l.view).toBe('open');
        l.send({ type: 'acted' });
        expect(l.view).toBe('open');
    });

    it('holds the visitor’s choice: opened stays open, folded only ever peeks', () => {
        const l = log();
        l.send({ type: 'choose', open: true });
        l.send({ type: 'acted' });
        l.send(short);
        expect(l.view).toBe('open');
        l.send({ type: 'fold' });
        expect(l.view).toBe('folded');
        l.send(long);
        expect(l.view).toBe('peeking');
        l.send({ type: 'toggle' });
        expect(l.view).toBe('open');
        l.send({ type: 'toggle' });
        l.send(long);
        expect(l.view).toBe('peeking');
        l.send({ type: 'choose', open: false });
        expect(l.view).toBe('folded');
    });

    it('is put aside while something dives at you, and comes back as it was', () => {
        const l = log();
        l.send({ type: 'toggle' });
        l.send({ type: 'aside' });
        expect(l.view).toBe('folded');
        l.send({ type: 'back' });
        expect(l.view).toBe('open');
        // folded before: still folded after
        const m = log();
        m.send({ type: 'aside' });
        m.send({ type: 'back' });
        expect(m.view).toBe('folded');
    });

    it('forgets the visitor’s choice for a new visit', () => {
        const l = log();
        l.send({ type: 'fold' });
        l.machine.stop();
        l.start();
        l.send(long);
        expect(l.view).toBe('open');
    });
});
