import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHASE_WAYS } from './street-chase';
import { runSeconds } from './moves';
import { hurlMovers } from '#lib/visit/street/fx/hurl-flight';
import { DODGE_MOVES, DODGES, FIRST_HURL, HURL, HURL_KINDS, HURL_SLOT, hurlAt, hurlPath, hurlSlot, hurlsOf, isHurlSlot } from './hurl';

/** Every command name the shell knows, read from where they are made (`kit/shell/commands`). */
const shellVerbs = () => {
    const dir = join(process.cwd(), 'src/lib/kit/shell/commands');
    const source = readdirSync(dir)
        .filter((f) => f.endsWith('.ts') && !f.includes('.test.'))
        .map((f) => readFileSync(join(dir, f), 'utf8'))
        .join('\n');
    return new Set([...source.matchAll(/^\s{4,8}'?([a-z][a-z-]*)'?: \{/gm)].map((m) => m[1]));
};

describe('things hurled on the runs', () => {
    it('clears each kind with one word, and no word is a way of the chase or a word the shell knows', () => {
        for (const word of Object.values(HURL_KINDS)) expect(DODGES).toContain(word);
        const verbs = shellVerbs();
        for (const word of DODGES) {
            expect(CHASE_WAYS as readonly string[], word).not.toContain(word);
            expect(verbs.has(word), word).toBe(false);
        }
        // the old lure is gone: the fence is its own word now
        expect(CHASE_WAYS).toContain('fence');
    });

    it('throws at least one thing on every run, two on a long one, each inside the run and told before its window', () => {
        for (const way of CHASE_WAYS) {
            const hurls = hurlsOf(way);
            expect(hurls.length, way).toBeGreaterThanOrEqual(1);
            if (runSeconds(way) > 3) expect(hurls.length, way).toBe(2);
            for (const hurl of hurls) {
                expect(hurl.share).toBeGreaterThan(0);
                expect(hurl.share).toBeLessThan(0.85);
                expect(hurl.tell).toBe(HURL.tell);
                expect(hurl.window).toBeGreaterThanOrEqual(HURL.window[0]);
                expect(hurl.window).toBeLessThanOrEqual(HURL.window[1]);
                expect(hurl.word).toBe(HURL_KINDS[hurl.kind]);
            }
            const shares = hurls.map((h) => h.share);
            expect(shares).toEqual([...shares].sort((a, b) => a - b));
        }
    });

    it('is the same every visit (seeded)', () => {
        expect(hurlsOf('crossing')).toEqual(hurlsOf('crossing'));
        expect(JSON.stringify(CHASE_WAYS.map(hurlsOf))).toBe(JSON.stringify(CHASE_WAYS.map(hurlsOf)));
    });

    it('comes from ahead or the side, reaches the eyes as its window ends, and flies on past if missed', () => {
        for (const way of [undefined, ...CHASE_WAYS]) {
            for (const hurl of way ? hurlsOf(way) : [FIRST_HURL]) {
                const path = hurlPath(way, hurl);
                const reach = hurl.tell + hurl.window;
                expect(Math.hypot(path.from[0] - path.land[0], path.from[2] - path.land[2])).toBeGreaterThan(20);
                const there = hurlAt(path, hurl, reach);
                for (let i = 0; i < 3; i++) expect(there[i]).toBeCloseTo(path.land[i], 5);
                const start = hurlAt(path, hurl, 0);
                for (let i = 0; i < 3; i++) expect(start[i]).toBeCloseTo(path.from[i], 5);
                const later = hurlAt(path, hurl, reach * 1.6);
                expect(Math.hypot(later[0] - path.land[0], later[2] - path.land[2])).toBeGreaterThan(5);
            }
        }
    });

    it('has a mover and a slot for every thing thrown, past every person', () => {
        const movers = hurlMovers();
        expect(movers).toHaveLength(1 + CHASE_WAYS.reduce((n, w) => n + hurlsOf(w).length, 0));
        movers.forEach(({ way, id }, i) => expect(hurlSlot(way, id)).toBe(HURL_SLOT + i));
        expect(isHurlSlot(hurlSlot('crossing', 0))).toBe(true);
        expect(isHurlSlot(12)).toBe(false);
    });

    it('throws nothing to jump over in the alley (leg 3)', () => {
        for (const way of ['shotengai', 'arches'] as const) {
            for (const hurl of hurlsOf(way)) expect(hurl.word, way).not.toBe('jump');
        }
    });

    it('dodges each word by a parkour move', () => {
        expect(DODGE_MOVES).toEqual({ jump: 'vault', duck: 'slide', slide: 'slide' });
    });
});
