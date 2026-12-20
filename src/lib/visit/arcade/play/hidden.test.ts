import { describe, expect, it } from 'vitest';
import { morseUnits, readMorse, stepOf, STEPS_PER_BAR, trackEvents, JUKEBOX } from '#lib/kit/audio';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import { HIDDEN, hiddenIn, QUORUM_BLINK, QUORUM_CARD, RAINLINE_SCORES, SAVE_TEXT } from './hidden';
import { LESSONS } from '#lib/visit/arcade/cabinets/lessons';
import { PRIZES, THINGS } from '#lib/visit/arcade/room/room';
import { TELL_DEFS } from './tells';

/** What would say it plainly: the vocabulary in plain words, or the Watcher named. */
const PLAIN = /watcher|watching|watched|we can see you|i see you|we see you|keep copies|keeps copies/i;

describe('what FOUR NINES hides', () => {
    it('really hides each message: decoded from the thing itself, it says what it should', () => {
        for (const hidden of HIDDEN.filter((h) => h.decode)) expect(hidden.decode!().replace(/\s/g, ''), hidden.id).toBe(hidden.message.replace(/\s/g, ''));
        expect(HIDDEN.filter((h) => h.decode).length).toBeGreaterThanOrEqual(12);
    });

    it('spells I SEE YOU down the track list, FACE in a hook, and taps it in Morse in the hats', () => {
        expect(JUKEBOX.map((t) => t.title[0]).join('')).toBe('ISEEYOU');
        expect(readMorse(morseUnits('I SEE YOU'))).toBe('I SEE YOU');
        // the Morse is in the open hats, at the hats' own level: no louder than any other hat
        const hats = Array.from({ length: 64 * STEPS_PER_BAR }, (_, s) => trackEvents(s, 3))
            .flat()
            .filter((e) => e.kind === 'hat');
        const levels = new Set(hats.map((h) => (h.kind === 'hat' ? h.level : 0)));
        expect([...levels].sort()).toEqual([0.35, 0.7]);
        // one track runs at 114.08 beats a minute, the iris service's uptime
        expect(60 / stepOf(6) / 4).toBeCloseTo(114.08, 6);
    });

    it('blinks ICU on QUORUM’s third lamp, as the shader has it', () => {
        const source = new ShaderLibrary().get('cabinet').fragmentSource;
        const value = (name: string) => Number(source.match(new RegExp(`${name}: \\w+ = (\\d+)`))![1]);
        const [low, high, length] = ['QUORUM_BLINK_LOW', 'QUORUM_BLINK_HIGH', 'QUORUM_BLINK_UNITS'].map(value);
        const units = Array.from({ length }, (_, i) => (i < 32 ? ((low >>> i) & 1) === 1 : ((high >>> (i - 32)) & 1) === 1));
        expect(readMorse(units)).toBe(QUORUM_BLINK);
        // and RAINLINE's table names I, C, U, in that order, with its scores
        const names = RAINLINE_SCORES.map((s) => 10 + s.name.charCodeAt(0) - 65);
        expect(source).toContain(`array<u32, 3>(${names.map((c) => `${c}u`).join(', ')})`);
        expect(source).toContain(`array<u32, 3>(${RAINLINE_SCORES.map((s) => `${s.score}u`).join(', ')})`);
    });

    it('never says any of it plainly, and never names what watches', () => {
        const words = [
            ...THINGS.flatMap((t) => [t.look, t.use ?? '', t.keep ?? '', ...(t.text ?? [])]),
            ...PRIZES.map((p) => p.look),
            ...HIDDEN.flatMap((h) => [h.surface, h.second ?? '']),
            ...TELL_DEFS.flatMap((t) => [...t.lines('GUEST'), t.after?.line ?? '']),
            ...LESSONS.flatMap((l) => [l.cleared, ...l.steps.flatMap((s) => [s.say, ...s.hints])]),
            ...JUKEBOX.map((t) => t.title),
            QUORUM_CARD,
            ...SAVE_TEXT
        ];
        for (const line of words) expect(line).not.toMatch(PLAIN);
    });

    it('gives a second look only to things that hide something, and every merch prize hides something', () => {
        for (const prize of PRIZES) expect(hiddenIn(prize.id)?.second, prize.id).toBeTruthy();
        expect(hiddenIn('bench')).toBeUndefined();
    });
});
