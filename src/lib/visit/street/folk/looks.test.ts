import { describe, expect, it } from 'vitest';
import { LOOK_BEATS, LOOK_TIMES, Looks, ODD_LINE, type LookAsk, type LookView } from './looks';

const FRAME = 1 / 30;
const ASK: LookAsk = { dt: FRAME, allowed: true, options: [3, 5, 8], typing: false };

/** Runs a visit's worth of frames, handing back what each frame drew, and the lines said. */
const visit = (seed: number, seconds: number, over: Partial<LookAsk> | ((t: number) => Partial<LookAsk>) = {}, reduced = false) => {
    const looks = new Looks({ seed, reduced });
    const views: LookView[] = [];
    const nodes: string[] = [];
    const said: string[] = [];
    for (let t = 0; t < seconds; t += FRAME) {
        looks.tick({ ...ASK, ...(typeof over === 'function' ? over(t) : over) });
        views.push(looks.view());
        nodes.push(looks.node);
        const line = looks.takeLine();
        if (line) said.push(line);
    }
    return { looks, views, nodes, said };
};

/** The runs of one look's states, as they came. */
const courses = (nodes: string[]) => {
    const out: string[][] = [];
    let run: string[] = [];
    nodes.forEach((node, i) => {
        if (node !== 'normal' && nodes[i - 1] === 'normal') run = [];
        if (node !== 'normal' && node !== run.at(-1)) run.push(node);
        if (node === 'normal' && nodes[i - 1] !== 'normal' && i) out.push(run);
    });
    return out;
};

describe('the arcade people’s looks', () => {
    it('begin after a seeded wait, and go turning, staring, glitching, and back to normal', () => {
        const { nodes } = visit(5, 120);
        expect(nodes.slice(0, 3)).toEqual(['normal', 'normal', 'normal']);
        const first = courses(nodes)[0];
        expect(first.slice(0, 3)).toEqual(['turning', 'staring', 'glitching']);
        expect(nodes.at(-1)).toBe('normal');
    });

    it('come a few times in a visit, never over the most, and never two at once', () => {
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
            const { views, nodes } = visit(seed, 600);
            const looks = courses(nodes).length;
            expect(looks).toBeGreaterThanOrEqual(LOOK_TIMES.most[0]);
            expect(looks).toBeLessThanOrEqual(LOOK_TIMES.most[1]);
            // one person at a time: whoever is looking is one of those in view
            expect(views.every((v) => v.person === undefined || [3, 5, 8].includes(v.person))).toBe(true);
        }
    });

    it('is seeded: the same visit looks the same, and another seed another', () => {
        expect(visit(9, 200).views).toEqual(visit(9, 200).views);
        expect(visit(9, 200).views).not.toEqual(visit(10, 200).views);
    });

    it('keeps its gaps and its stare to the bounds it names', () => {
        const { nodes } = visit(6, 600);
        const starts = nodes.flatMap((n, i) => (n === 'turning' && nodes[i - 1] === 'normal' ? [i * FRAME] : []));
        expect(starts[0]).toBeGreaterThanOrEqual(LOOK_TIMES.first[0] - FRAME);
        expect(starts[0]).toBeLessThanOrEqual(LOOK_TIMES.first[1] + FRAME * 3);
        const stared = nodes.filter((n) => n === 'staring').length * FRAME;
        expect(stared / starts.length).toBeGreaterThanOrEqual(LOOK_TIMES.stare[0] - FRAME);
        expect(stared / starts.length).toBeLessThanOrEqual(LOOK_TIMES.stare[1] + FRAME);
        for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThan(LOOK_TIMES.gap[0]);
    });

    it('turns the head round, then the eyes light, never before the head is round, and has no colour but the figure’s yellow', () => {
        const { views } = visit(5, 120);
        expect(views.filter((v) => v.yellow).length).toBeGreaterThan(0);
        for (const v of views) {
            if (v.yellow && v.tear === 0) expect(v.turn).toBe(1);
            // the head only comes round while the eyes are pale
            if (v.turn > 0 && v.turn < 1) expect(v.yellow).toBe(false);
            // (the lit ones are the figure's yellow, nothing else: a view has no colour but that)
            expect(Object.keys(v).sort()).toEqual(['person', 'tear', 'turn', 'yellow']);
        }
    });

    it('does not move them while the head is on them, and tears only on the way back', () => {
        const { views } = visit(5, 120);
        for (let i = 1; i < views.length; i++) {
            const [was, now] = [views[i - 1], views[i]];
            // the head is round and the eyes lit: nothing changes but the tear taking over
            if (was.turn === 1 && was.tear === 0 && now.person === was.person && now.tear === 0) expect(now.turn).toBe(1);
        }
        expect(views.some((v) => v.tear > 0)).toBe(true);
        expect(views.filter((v) => v.tear > 0).every((v) => v.person !== undefined)).toBe(true);
    });

    it('ends as it began: the person facing as before, pale-eyed, untorn', () => {
        const { views, looks } = visit(5, 200);
        expect(looks.node).toBe('normal');
        expect(views.at(-1)).toEqual({ person: undefined, turn: 0, yellow: false, tear: 0 });
        // and the person is left at the start of each look, never partway
        expect(views.filter((v) => v.person === undefined).every((v) => v.turn === 0 && !v.yellow && v.tear === 0)).toBe(true);
    });

    it('waits while nobody is in view, and begins when someone is', () => {
        const { nodes } = visit(5, 120, (t) => ({ options: t < 60 ? [] : [3] }));
        expect(nodes.slice(0, Math.floor(60 / FRAME)).every((n) => n === 'normal')).toBe(true);
        expect(nodes.some((n) => n === 'turning')).toBe(true);
    });

    it('only picks a person who is in view', () => {
        const { views } = visit(5, 300, { options: [7] });
        expect(new Set(views.map((v) => v.person).filter((p) => p !== undefined))).toEqual(new Set([7]));
    });
});

describe('the arcade people’s looks, in the walk', () => {
    it('never begin while the walk holds you, and the gap does not run down meanwhile', () => {
        const { nodes } = visit(5, 120, { allowed: false });
        expect(nodes.every((n) => n === 'normal')).toBe(true);
        const { nodes: later } = visit(5, 120, (t) => ({ allowed: t > 100 }));
        expect(later.slice(0, Math.floor(100 / FRAME)).every((n) => n === 'normal')).toBe(true);
        // the wait ran only once let go: the first look is not at once
        const first = later.findIndex((n) => n === 'turning') * FRAME;
        expect(first).toBeGreaterThan(100 + LOOK_TIMES.first[0] - 1);
    });

    it('end where they stand when the walk holds you mid-look, and are as they were', () => {
        const { views, nodes } = visit(5, 120, (t) => ({ allowed: !(t > 14 && t < 70) }));
        // whatever was begun by then is over at once when it is held
        expect(nodes.slice(Math.floor(14.2 / FRAME) + 1, Math.floor(70 / FRAME)).every((n) => n === 'normal')).toBe(true);
        expect(views[Math.floor(15 / FRAME)]).toEqual({ person: undefined, turn: 0, yellow: false, tear: 0 });
    });

    it('play on the street’s own beat only: it is `roam`', () => {
        expect(LOOK_BEATS).toEqual(['roam']);
    });
});

describe('WINSLOW sees one', () => {
    it('says it is odd the first time, once, and the looks go on silent after', () => {
        const { said, nodes } = visit(5, 600);
        expect(said).toEqual([ODD_LINE]);
        expect(courses(nodes).length).toBeGreaterThan(1);
        expect(nodes.filter((n) => n === 'noticed').length * FRAME).toBeLessThan(LOOK_TIMES.noticed + 1);
    });

    it('does not speak over a line being typed: that look passes unremarked, and the next may be remarked', () => {
        const { said, nodes } = visit(5, 600, (t) => ({ typing: t < 40 }));
        expect(said).toEqual([ODD_LINE]);
        const first = nodes.findIndex((n) => n === 'noticed') * FRAME;
        expect(first).toBeGreaterThan(40);
    });

    it('waits at the line, rather than losing it, while a line is typed over it', () => {
        const looks = new Looks({ seed: 5, reduced: false });
        let said = 0;
        for (let t = 0; t < 120; t += FRAME) {
            looks.tick({ ...ASK, typing: looks.node === 'noticed' && t % 20 < 10 });
            said += looks.takeLine() ? 1 : 0;
        }
        expect(said).toBeLessThanOrEqual(1);
    });
});

describe('the arcade people’s looks, under reduced motion', () => {
    it('are a steady yellow glance, no tear anywhere, and a cut back to normal; his line still said', () => {
        const { views, said } = visit(5, 300, {}, true);
        expect(views.every((v) => v.tear === 0)).toBe(true);
        expect(views.some((v) => v.yellow)).toBe(true);
        // the head is round the moment they look, and back the moment it is over
        for (const v of views) expect(v.turn === 0 || v.turn === 1).toBe(true);
        expect(said).toEqual([ODD_LINE]);
    });
});
