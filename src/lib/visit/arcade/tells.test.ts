import { describe, expect, it } from 'vitest';
import { tellDef, TELL_DEFS } from './tells';

const moment = (over: Partial<Parameters<(typeof TELL_DEFS)[number]['when']>[0]> = {}) => ({ name: 'ls', args: [] as string[], spot: 'floor' as never, walked: false, ...over });

describe('tells', () => {
    it('has each tell once, with its own lines, and finds it by name', () => {
        expect(new Set(TELL_DEFS.map((t) => t.id)).size).toBe(TELL_DEFS.length);
        for (const t of TELL_DEFS) {
            expect(tellDef(t.id)).toBe(t);
            expect(t.lines('ALIAS').length, t.id).toBeGreaterThan(0);
        }
    });

    it('is never named, never plain: no line says anything watches', () => {
        for (const t of TELL_DEFS) for (const line of [...t.lines('ALIAS'), t.after?.line ?? '']) expect(line, t.id).not.toMatch(/watch|spy|record(ed|ing)|surveil/i);
    });

    it('sets nothing off on an ordinary line', () => {
        for (const t of TELL_DEFS) expect(t.when(moment()), t.id).toBe(false);
    });

    it('sets off the scores when they are read, the demo when played, and the rest where you walk', () => {
        const by = (id: string) => TELL_DEFS.find((t) => t.id === id)!;

        expect(by('scores').when(moment({ name: 'cat', args: ['scores'] }))).toBe(true);
        expect(by('demo').when(moment({ name: 'play', args: ['packet-run'] }))).toBe(true);
        expect(by('quorum').when(moment({ name: 'play', args: ['quorum'] }))).toBe(true);
        expect(by('claw').when(moment({ spot: 'claw' as never, walked: true }))).toBe(true);
        expect(by('claw').when(moment({ spot: 'claw' as never, walked: false }))).toBe(false);
        expect(by('receipt').when(moment({ spot: 'counter' as never, walked: true }))).toBe(true);
    });

    it('names the visitor’s alias in its lines where it speaks of them', () => {
        expect(tellDef('scores').lines('NULL_MOTH').join(' ')).toContain('NULL_MOTH');
        expect(tellDef('receipt').lines('NULL_MOTH').join(' ')).toContain('NULL_MOTH');
    });

    it('escalates: later tells come with later lessons, the last once all is done', () => {
        expect(TELL_DEFS.at(-1)!.lesson).toBe('done');
        expect(TELL_DEFS[0].lesson).not.toBe('done');
    });
});
