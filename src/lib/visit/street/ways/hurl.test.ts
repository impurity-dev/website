import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHASE_WAYS } from './street-chase';
import { runSeconds } from './moves';
import { BUDGET } from './budget';
import { hurlMovers } from '#lib/visit/street/fx/hurl-flight';
import {
    boltAt,
    DODGE_MOVES,
    DODGES,
    FIRST_HURL,
    firedAt,
    FLIER_SEEN,
    HURL,
    HURL_KINDS,
    HURL_SLOT,
    hurlAt,
    hurlPath,
    hurlSlot,
    hurlsOf,
    isHurlSlot,
    ROAD_WAYS,
    STANDOFF
} from './hurl';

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
        for (const way of ROAD_WAYS) {
            const hurls = hurlsOf(way);
            expect(hurls.length, way).toBeGreaterThanOrEqual(1);
            if (runSeconds(way) > BUDGET.hurls.longRun) expect(hurls.length, way).toBe(2);
            for (const hurl of hurls) {
                expect(hurl.share).toBeGreaterThan(0.25);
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
                // it flies down the way you run (round its corners), from some way off
                const flown = path.route.slice(0, path.landed + 1).reduce((n, p, i, r) => (i ? n + Math.hypot(p[0] - r[i - 1][0], p[2] - r[i - 1][2]) : 0), 0);
                expect(flown).toBeGreaterThan(6);
                expect(Math.hypot(path.from[0] - path.land[0], path.from[2] - path.land[2])).toBeGreaterThan(4);
                // (a flier stands off and fires; its bolt is what reaches you: the next test)
                if (hurl.kind === 'drone') continue;
                const there = hurlAt(path, hurl, reach);
                for (let i = 0; i < 3; i++) expect(there[i]).toBeCloseTo(path.land[i], 5);
                const start = hurlAt(path, hurl, 0);
                for (let i = 0; i < 3; i++) expect(start[i]).toBeCloseTo(path.from[i], 5);
                const later = hurlAt(path, hurl, reach * 1.6);
                expect(Math.hypot(later[0] - path.land[0], later[2] - path.land[2])).toBeGreaterThan(5);
            }
        }
    });

    it('has a flier come in, stand off at least STANDOFF from you, fire a bolt that reaches you as the window ends, and break off climbing', () => {
        const fliers = CHASE_WAYS.flatMap((way) =>
            hurlsOf(way)
                .filter((h) => h.kind === 'drone')
                .map((hurl) => ({ way, hurl }))
        );
        expect(fliers.length).toBeGreaterThan(0);
        for (const { way, hurl } of fliers) {
            const path = hurlPath(way, hurl);
            const reach = hurl.tell + hurl.window;
            const where = `${way}:${hurl.id}`;
            let nearest = Infinity;
            for (let t = 0; t <= reach * FLIER_SEEN; t += reach / 60) {
                const at = hurlAt(path, hurl, t);
                nearest = Math.min(nearest, Math.hypot(at[0] - path.land[0], at[2] - path.land[2]));
            }
            expect(nearest, where).toBeGreaterThanOrEqual(STANDOFF - 1.5);
            // no bolt before it fires; then it flies from the flier to you, there as the window ends
            expect(boltAt(path, hurl, firedAt(hurl) - 0.01), where).toBeUndefined();
            const first = boltAt(path, hurl, firedAt(hurl))!;
            const flier = hurlAt(path, hurl, firedAt(hurl));
            for (let i = 0; i < 3; i++) expect(first[i], where).toBeCloseTo(flier[i], 5);
            const hit = boltAt(path, hurl, reach)!;
            for (let i = 0; i < 3; i++) expect(hit[i], where).toBeCloseTo(path.land[i], 5);
            // it breaks off, higher than it came
            expect(hurlAt(path, hurl, reach * FLIER_SEEN)[1], where).toBeGreaterThanOrEqual(flier[1]);
        }
        for (const way of CHASE_WAYS) for (const hurl of hurlsOf(way)) if (hurl.kind !== 'drone') expect(boltAt(hurlPath(way, hurl), hurl, 1)).toBeUndefined();
    });

    it('has a mover and a slot for every thing thrown, past every person', () => {
        const movers = hurlMovers();
        expect(movers).toHaveLength(1 + CHASE_WAYS.reduce((n, w) => n + hurlsOf(w).length, 0));
        movers.forEach(({ way, id }, i) => expect(hurlSlot(way, id)).toBe(HURL_SLOT + i));
        expect(isHurlSlot(hurlSlot('crossing', 0))).toBe(true);
        expect(isHurlSlot(12)).toBe(false);
    });

    it('throws nothing to jump or slide under off the road: not in the alley, the climb, the roofs or the train’s leg (owner, 2026-12-27)', () => {
        const off = CHASE_WAYS.filter((way) => !ROAD_WAYS.includes(way));
        expect(off).toEqual(expect.arrayContaining(['shotengai', 'arches', 'alley', 'escape', 'pipe', 'gap', 'train', 'gantry']));
        for (const way of off) expect(hurlsOf(way), way).toEqual([]);
        expect(ROAD_WAYS).toEqual(expect.arrayContaining(['awnings', 'crossing', 'stall', 'club', 'stairs', 'fence']));
    });

    it('dodges each word by a parkour move', () => {
        expect(DODGE_MOVES).toEqual({ jump: 'vault', duck: 'duck', slide: 'slide' });
    });
});
