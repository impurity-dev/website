import type { Speaker } from '#lib/content/speakers';
import { describe, expect, it } from 'vitest';
import { BEATS, TIPS } from './story-script';
import { BEAT_EMOTION, corruptionOf, dyingOf, emotionOf, unmet } from './emotions';
import { CallStack, MOST_SHOWN, holdFor, parts, type CallSnapshot, type Line, type TransmissionSound } from './transmission';
import { following } from './transmission';

const line = (serial: number, text = 'Hello there, friend.', who: Speaker = 'vesper'): Line => ({
    who,
    text,
    serial
});

const setup = () => {
    const sounds: TransmissionSound[] = [];
    const stack = new CallStack({ onSound: (s) => sounds.push(s) });
    let calls: readonly CallSnapshot[] = [];
    stack.subscribe((s) => (calls = s.calls));
    const run = (seconds: number) => {
        for (let i = 0; i < Math.round(seconds * 20); i++) stack.tick(0.05);
    };
    return { stack, sounds, run, calls: () => calls };
};

describe('a stack of incoming calls', () => {
    it('buzzes in, types, is held on a timer, and swipes away, with a sound for coming and going', () => {
        const { stack, sounds, run, calls } = setup();
        stack.say(line(1));
        expect(calls().map((c) => c.state)).toEqual(['incoming']);
        run(0.6);
        expect(calls()[0].state).toBe('talking');
        expect(calls()[0].left).toBeUndefined();
        run(0.9);
        // held: the timer is running, and counts down from the hold
        const held = calls()[0];
        expect(held.state).toBe('lingering');
        expect(held.left).toBeGreaterThan(0);
        expect(held.left).toBeLessThanOrEqual(holdFor(line(1).text));
        run(1);
        expect(calls()[0].left!).toBeLessThan(held.left!);
        run(holdFor(line(1).text) - 1.5);
        expect(calls()[0].state).toBe('leaving');
        run(0.5);
        expect(calls()).toEqual([]);
        const kinds = sounds.map((s) => s.kind);
        expect(kinds[0]).toBe('in');
        expect(kinds.at(-1)).toBe('out');
        expect(kinds.filter((k) => k === 'blip').length).toBeGreaterThan(3);
    });

    it('times a longer line longer', () => {
        expect(holdFor('x'.repeat(300))).toBeGreaterThan(holdFor('hi'));
    });

    it('blips in the voice of whoever speaks', () => {
        const { stack, sounds, run } = setup();
        stack.say(line(1, 'abcdefgh', 'orin'));
        run(1);
        expect(sounds.filter((s) => s.kind === 'blip').every((s) => s.who === 'orin')).toBe(true);
    });

    it('puts each new call at the bottom, below the ones already up, all up at once', () => {
        const { stack, run, calls } = setup();
        stack.say(line(1));
        run(0.2);
        stack.say(line(2));
        run(0.2);
        stack.say(line(3));
        expect(calls().map((c) => c.line.serial)).toEqual([1, 2, 3]);
        expect(new Set(calls().map((c) => c.id)).size).toBe(3);
    });

    it('sends the oldest away when a fourth comes, so only a few are ever up', () => {
        const { stack, calls } = setup();
        for (let i = 1; i <= MOST_SHOWN + 1; i++) stack.say(line(i));
        const live = calls().filter((c) => c.state !== 'leaving');
        expect(live).toHaveLength(MOST_SHOWN);
        expect(calls()[0].state).toBe('leaving');
        expect(calls()[0].line.serial).toBe(1);
    });

    it('closes the gap when one goes: the others stay in order, and keep their ids', () => {
        const { stack, run, calls } = setup();
        stack.say(line(1, 'a'));
        run(0.3);
        stack.say(line(2, 'x'.repeat(400)));
        const ids = calls().map((c) => c.id);
        run(5);
        // the first has been and gone; the second, long, is still up, in the first place now
        expect(calls().map((c) => c.id)).toEqual([ids[1]]);
    });

    it('is heard typing only for the newest call', () => {
        const { stack, sounds, run } = setup();
        stack.say(line(1, 'abcdefghijklmnop', 'orin'));
        run(0.6);
        stack.say(line(2, 'abcdefghijklmnop', 'vesper'));
        const before = sounds.filter((s) => s.kind === 'blip' && s.who === 'orin').length;
        run(1);
        expect(sounds.filter((s) => s.kind === 'blip' && s.who === 'orin')).toHaveLength(before);
        expect(sounds.some((s) => s.kind === 'blip' && s.who === 'vesper')).toBe(true);
    });

    it('skips ahead to the whole line, and then sends it away', () => {
        const { stack, run, calls } = setup();
        stack.say(line(1, 'x'.repeat(200)));
        run(0.6);
        stack.skip();
        expect(calls()[0].state).toBe('lingering');
        stack.skip();
        expect(calls()[0].state).toBe('leaving');
    });

    it('shows a line whole, at once, when told to (reduced motion)', () => {
        const sounds: TransmissionSound[] = [];
        const stack = new CallStack({ onSound: (s) => sounds.push(s) });
        stack.instant = true;
        let calls: readonly CallSnapshot[] = [];
        stack.subscribe((s) => (calls = s.calls));
        stack.say(line(1));
        stack.tick(0.01);
        stack.tick(0.01);
        expect(calls[0].state).toBe('lingering');
        expect(sounds.some((s) => s.kind === 'blip')).toBe(false);
    });

    it('puts one call away when it is dismissed, and every one when cleared', () => {
        const { stack, run, calls } = setup();
        stack.say(line(1));
        stack.say(line(2));
        run(0.2);
        stack.dismiss(calls()[0].id);
        expect(calls()[0].state).toBe('leaving');
        expect(calls()[1].state).not.toBe('leaving');
        stack.clear();
        expect(calls().every((c) => c.state === 'leaving')).toBe(true);
        run(1);
        expect(calls()).toEqual([]);
    });
});

describe('how the speakers feel', () => {
    it('has an emotion for every beat', () => {
        for (const beat of BEATS) expect(BEAT_EMOTION[beat.id]).toBeDefined();
    });

    it('shows WINSLOW overrun as glitching, and a tip by what it is about', () => {
        expect(emotionOf('overrun', 'anything', 'chase1')).toBe('glitch');
        expect(emotionOf('vesper', 'x', 'fall')).toBe('afraid');
        expect(emotionOf('orin', TIPS.evaded.text, undefined)).toBe('relieved');
        expect(emotionOf('orin', 'unknown', undefined)).toBe('calm');
    });

    it('picks the ways pointed down out of a line, whole words only', () => {
        expect(parts('Under the arches, then cd arches!', ['arches'])).toEqual([
            { text: 'Under the ', way: false },
            { text: 'arches', way: true },
            { text: ', then cd ', way: false },
            { text: 'arches', way: true },
            { text: '!', way: false }
        ]);
        expect(parts('a torch', ['arch'])).toEqual([{ text: 'a torch', way: false }]);
        expect(parts('nothing', [])).toEqual([{ text: 'nothing', way: false }]);
    });

    it('keeps VESPER and ORIN a mystery until the crew has been met (at `safe`), the run included', () => {
        const ids = BEATS.map((b) => b.id);
        const calls = BEATS.flatMap((b) => [{ who: b.who, id: b.id }, ...(b.counter ?? []).map((c) => ({ who: c.who, id: b.id }))]);
        for (const { who, id } of calls) {
            const before = ids.indexOf(id) < ids.indexOf('safe');
            expect(unmet(who, id), `${who} at ${id}`).toBe(before && (who === 'vesper' || who === 'orin'));
        }
        expect(unmet('vesper', 'chase3')).toBe(true);
        expect(unmet('butler', 'cliff')).toBe(false);
        expect(unmet('vesper', undefined)).toBe(false);
    });

    it('corrupts WINSLOW more as the opening goes, and kills him as his last line is typed', () => {
        const steps = ['ride', 'platform', 'roam', 'leave', 'stare', 'stir', 'notice'] as const;
        const levels = steps.map((b) => corruptionOf(b === 'notice' ? 'overrun' : 'butler', b));
        expect(levels).toEqual([...levels].sort((a, b) => a - b));
        expect(levels[0]).toBe(0);
        expect(levels.at(-1)).toBe(1);
        expect(corruptionOf('vesper', 'notice')).toBe(0);
        expect(dyingOf('overrun', 'notice', 0, 80)).toBe(0);
        expect(dyingOf('overrun', 'notice', 40, 80)).toBe(0.5);
        expect(dyingOf('overrun', 'notice', 80, 80)).toBe(1);
        expect(dyingOf('butler', 'stir', 40, 80)).toBe(0);
    });

    it('shows the Watcher as only looking, and the crew in the run as frightened or set', () => {
        expect(emotionOf('watcher', 'I SEE YOU.', 'seen')).toBe('angry');
        expect(emotionOf('vesper', 'x', 'chase6')).toBe('afraid');
    });
});

describe('a call too long for its box', () => {
    it('stays put while the typing is in view, then follows it down, never back', () => {
        expect(following(0, 80, 20)).toBe(0);
        expect(following(0, 80, 100)).toBe(20);
        expect(following(40, 80, 100)).toBe(40);
    });
});
