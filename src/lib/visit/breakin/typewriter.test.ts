import { describe, expect, it } from 'vitest';
import { PACE, Typewriter } from './typewriter';

const run = (t: Typewriter, seconds: number) => {
    const ticks = { typed: 0, printed: 0 };
    for (let i = 0; i < Math.round(seconds * 60); i++) {
        const { typed, printed } = t.step(1 / 60);
        ticks.typed += typed;
        ticks.printed += printed;
    }
    return ticks;
};

describe('the rig typing', () => {
    it('types a command for you a key at a time, a click for every key but the spaces', () => {
        const t = new Typewriter();
        t.push([{ text: '$ ifup ghost0', tone: 'typed' }]);
        run(t, 0.25);
        expect(t.lines[0].text.length).toBeGreaterThan(2);
        expect(t.lines[0].text.length).toBeLessThan(13);
        expect('$ ifup ghost0'.startsWith(t.lines[0].text)).toBe(true);
        const ticks = run(t, 2).typed;
        expect(t.busy).toBe(false);
        expect(t.lines).toEqual([{ text: '$ ifup ghost0', tone: 'typed' }]);
        expect(ticks).toBeGreaterThan(0);
    });

    it('clicks once per key typed', () => {
        const t = new Typewriter();
        t.push([{ text: 'ab cd', tone: 'typed' }]);
        expect(run(t, 5 / PACE.typed + 0.1)).toEqual({ typed: 4, printed: 0 });
    });

    it('prints the machine’s answer quickly, ticking as it goes, in order', () => {
        const t = new Typewriter();
        const lines = [
            { text: 'link up on ghost0', tone: 'good' as const },
            { text: 'scanning 10.0.0.0/24', tone: 'info' as const }
        ];
        t.push(lines);
        const { typed, printed } = run(t, 0.5);
        expect(t.lines).toEqual(lines);
        expect(typed).toBe(0);
        expect(printed).toBeGreaterThan(5);
        expect(printed).toBeLessThan(37);
    });

    it('shows what you typed yourself at once, without clicks (your own keys made them)', () => {
        const t = new Typewriter();
        t.push([{ text: '$ nmap', tone: 'typed' }], true);
        expect(t.step(0)).toEqual({ typed: 0, printed: 0 });
        expect(t.lines).toEqual([{ text: '$ nmap', tone: 'typed' }]);
    });

    it('can show everything at once, silently', () => {
        const t = new Typewriter();
        t.push([{ text: 'a long answer', tone: 'info' }]);
        t.flush();
        expect(t.busy).toBe(false);
        expect(t.lines).toEqual([{ text: 'a long answer', tone: 'info' }]);
    });
});
