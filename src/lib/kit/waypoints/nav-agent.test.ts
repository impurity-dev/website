import { describe, expect, it, vi } from 'vitest';
import { NavAgent, groundOf, Layout, type Table } from './index';

/** a ── b ── c in a line, and a second way from b to c round the side (through `d`). */
const TABLE: Table = {
    waypoints: {
        a: { at: [0, 0, 0], look: [10, 0, 0], names: ['start'] },
        b: { at: [10, 0, 0], look: [10, 0, 10] },
        c: { at: [10, 0, 10], look: [0, 0, 10], names: ['the end'] },
        d: { at: [20, 0, 5], look: [10, 0, 5] }
    },
    ways: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'b', to: 'd' },
        { from: 'd', to: 'c' }
    ]
};
const SPEEDS = { walk: 10, run: 20, ride: 10 };
const make = () => new NavAgent({ ground: groundOf(new Layout({ table: TABLE }), { id: 'test', start: 'a', speeds: SPEEDS }) });
const run = (t: ReturnType<typeof make>, seconds: number, dt = 1 / 60) => {
    for (let s = 0; s < seconds; s += dt) t.step(dt);
};

describe('a table of waypoints', () => {
    it('answers to a waypoint’s id or any of its names, and to nothing else', () => {
        const l = new Layout({ table: TABLE });
        expect(l.find('b')).toBe('b');
        expect(l.find('The End')).toBe('c');
        expect(l.find('nowhere')).toBeUndefined();
    });

    it('refuses a way to a waypoint that is not there: it is a typo', () => {
        expect(() => new Layout({ table: { waypoints: TABLE.waypoints, ways: [{ from: 'a', to: 'z' }] } })).toThrow(/'z'/);
    });

    it('makes each way a line through the waypoints it names, either way', () => {
        const { navMesh } = new Layout({
            table: { waypoints: TABLE.waypoints, ways: [{ from: 'a', to: 'c', via: [[10, 0, 0]] }] }
        });
        expect(navMesh.hop('a', 'c')!.legs[0].points).toEqual([
            [0, 0, 0],
            [10, 0, 0],
            [10, 0, 10]
        ]);
        expect(navMesh.hop('c', 'a')!.legs[0].points[0]).toEqual([10, 0, 10]);
    });
});

describe('a traveller on it', () => {
    it('starts standing at its waypoint, looking at what it is for', () => {
        const t = make();
        expect(t.node).toBe('a');
        expect(t.machine.state).toBe('at:a');
        expect(t.heading).toBeCloseTo(Math.PI / 2);
    });

    it('goes where it is told, at its pace, and says where it passes and arrives', () => {
        const t = make();
        const seen: string[] = [];
        t.onWaypoint((p) => seen.push(`${p.kind}:${p.node}`));
        const told = t.go('the end');
        expect(told).toEqual({ ok: true, seconds: 2, to: 'c' });
        run(t, 1);
        expect(t.state).toBe('walking');
        expect(t.at[0]).toBeGreaterThan(5);
        run(t, 1.2);
        expect(t.node).toBe('c');
        expect(t.machine.state).toBe('at:c');
        expect(seen).toEqual(['departed:a', 'passed:b', 'arrived:c']);
    });

    it('runs at its running pace, and a rate hurries it', () => {
        const [fast, hurried] = [make(), make()];
        expect(fast.go('b', true)).toMatchObject({ seconds: 0.5 });
        hurried.rate = 4;
        hurried.go('b');
        run(fast, 0.6);
        run(hurried, 0.3);
        expect(fast.node).toBe('b');
        expect(hurried.node).toBe('b');
    });

    it('takes the way named with `via` when there are two to the same place', () => {
        const direct = make();
        const round = make();
        direct.go('c');
        round.go('c', false, ['d']);
        run(round, 0.2);
        const left = round.machine.state;
        expect(left).toBe('along:a>b');
        run(round, 1.1);
        // past b, on the long way round to d, not straight on to c
        expect(round.machine.state).toBe('along:b>d');
        run(round, 3);
        expect(round.node).toBe('c');
        expect(direct.machine.state).toBe('along:a>b');
    });

    it('stops where it is, and goes on or turns back from there', () => {
        const t = make();
        t.go('c');
        run(t, 0.5);
        expect(t.stop()).toBe(true);
        const at = [...t.at];
        run(t, 1);
        expect(t.at).toEqual(at);
        expect(t.machine.state).toBe('halted:a>b');
        expect(t.node).toBeUndefined();
        expect(t.bound).toBe('c');
        expect(t.go('a')).toMatchObject({ ok: true });
        run(t, 1);
        expect(t.node).toBe('a');
    });

    it('is put at a waypoint with no walk, and refuses what it cannot do', () => {
        const t = make();
        t.place('c');
        expect(t.at).toEqual([10, 0, 10]);
        expect(t.machine.state).toBe('at:c');
        expect(t.go('c')).toMatchObject({ ok: false, error: expect.stringContaining('already') });
        expect(t.go('nowhere')).toMatchObject({ ok: false });
        expect(t.go('a', false, ['zzz'])).toMatchObject({ ok: false });
    });

    it('counts what it has walked and treads once a stride', () => {
        const t = make();
        const tread = vi.fn();
        t.onStep(tread);
        t.go('c');
        run(t, 3);
        expect(t.walked).toBeCloseTo(20, 0);
        expect(tread.mock.calls.length).toBe(3);
    });

    it('frozen, it does not move until let go', () => {
        const t = make();
        t.go('c');
        t.hold(true);
        run(t, 1);
        expect(t.at).toEqual([0, 0, 0]);
        t.hold(false);
        run(t, 3);
        expect(t.node).toBe('c');
    });
});
