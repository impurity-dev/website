import { describe, expect, it, vi } from 'vitest';
import { createAvatar } from './avatar';
import { landmark, route, secondsFor } from '#lib/visit/city/metropolis/nav/nav';

/** Run the avatar for `seconds`, in frames. */
const run = (a: ReturnType<typeof createAvatar>, seconds: number, dt = 1 / 60) => {
    for (let t = 0; t < seconds; t += dt) a.step(dt);
};

describe('the visitor in the city', () => {
    it('starts standing at the harbour, and has nowhere to go until told', () => {
        const a = createAvatar();
        expect(a.state).toBe('idle');
        expect(a.node).toBe('plaza:harbour');
        expect(a.at).toEqual(landmark('plaza:harbour').at);
        run(a, 5);
        expect(a.at).toEqual(landmark('plaza:harbour').at);
    });

    it('goes where it is told, takes about as long as it said, and stops there looking at the place', () => {
        const a = createAvatar();
        const arrived = vi.fn();
        a.onArrive(arrived);
        const told = a.go('edge');
        expect(told).toMatchObject({ ok: true, to: 'plaza:edge' });
        if (!told.ok) return;
        expect(told.seconds).toBeGreaterThan(5);
        expect(a.state).toBe('walking');
        expect(a.node).toBeUndefined();
        run(a, told.seconds + 1);
        expect(a.state).toBe('idle');
        expect(a.node).toBe('plaza:edge');
        expect(arrived).toHaveBeenCalledOnce();
        expect(arrived).toHaveBeenCalledWith('plaza:edge');
        expect(a.at).toEqual(landmark('plaza:edge').at);
    });

    it('does not arrive early, and runs in about half the time', () => {
        const slow = createAvatar();
        const fast = createAvatar();
        const [one, two] = [slow.go('edge'), fast.go('edge', true)];
        if (!one.ok || !two.ok) throw new Error('no way');
        expect(two.seconds).toBeLessThan(one.seconds * 0.7);
        run(slow, one.seconds * 0.5);
        expect(slow.state).toBe('walking');
        run(fast, two.seconds + 0.5);
        expect(fast.node).toBe('plaza:edge');
    });

    it('rides up the tendril, and a ride cannot be stopped: it goes on to its end', () => {
        const a = createAvatar();
        a.place('plaza:edge');
        a.go('service-row');
        let rode = false;
        for (let t = 0; t < 60 && !rode; t += 1 / 60) {
            a.step(1 / 60);
            rode = a.state === 'riding';
        }
        expect(rode).toBe(true);
        expect(a.stop()).toBe(false);
        expect(a.state).toBe('riding');
        expect(a.go('harbour')).toMatchObject({ ok: false });
        run(a, 30);
        expect(a.node).toBe('plaza:service-row');
    });

    it('stops where it stands, and goes on to where it was going, or back, from wherever that is', () => {
        const a = createAvatar();
        a.go('edge');
        run(a, 3);
        expect(a.stop()).toBe(true);
        expect(a.state).toBe('idle');
        expect(a.node).toBeUndefined();
        const here = [...a.at];
        run(a, 3);
        expect(a.at).toEqual(here);
        // on to the place it was going, from where it stopped: shorter than the whole way
        const onward = a.go('edge');
        expect(onward.ok).toBe(true);
        const whole = secondsFor(route('plaza:harbour', 'plaza:edge')!);
        if (onward.ok) expect(onward.seconds).toBeLessThan(whole);
        run(a, 30);
        expect(a.node).toBe('plaza:edge');
        // stopped again, and sent back the way it came
        const b = createAvatar();
        b.go('edge');
        run(b, 3);
        b.stop();
        const back = b.go('harbour');
        expect(back.ok).toBe(true);
        run(b, 20);
        expect(b.node).toBe('plaza:harbour');
    });

    it('says why it will not go: no such place, already there, no way yet', () => {
        const a = createAvatar();
        expect(a.go('nowhere')).toMatchObject({
            ok: false,
            error: expect.stringMatching(/no place/)
        });
        expect(a.go('harbour')).toMatchObject({
            ok: false,
            error: expect.stringMatching(/already at/)
        });
        a.place('plaza:edge');
        // the other region is across the water: there is no way on foot
        expect(a.go('west-bank')).toMatchObject({
            ok: false,
            error: expect.stringMatching(/no way/)
        });
    });

    it('takes a footfall every few paces on the ground, and none on a ride', () => {
        const a = createAvatar();
        const step = vi.fn();
        a.onStep(step);
        a.go('edge');
        run(a, 4);
        const walking = step.mock.calls.length;
        expect(walking).toBeGreaterThan(5);
        expect(walking).toBeLessThan(20);
        const b = createAvatar();
        b.place('plaza:service-row');
        b.go('about', false);
        const ride = vi.fn();
        b.onStep(ride);
        run(b, 3);
        expect(b.state === 'idle' || b.state === 'riding').toBe(true);
        expect(ride).not.toHaveBeenCalled();
    });

    it('faces the way it goes, and turns to the place when it gets there', () => {
        const a = createAvatar();
        a.go('edge');
        run(a, 4);
        // going east along the walkway
        expect(Math.sin(a.heading)).toBeGreaterThan(0.7);
        run(a, 30);
        const look = landmark('plaza:edge').look;
        const want = Math.atan2(look[0] - a.at[0], look[2] - a.at[2]);
        expect(Math.cos(a.heading - want)).toBeGreaterThan(0.99);
    });

    it('is carried to a place with no way, and put back at the start of a visit', () => {
        const a = createAvatar();
        a.place('plaza:cache-market');
        expect(a.node).toBe('plaza:cache-market');
        expect(a.at).toEqual(landmark('plaza:cache-market').at);
        a.reset();
        expect(a.node).toBe('plaza:harbour');
        expect(a.state).toBe('idle');
    });
});

describe('being frozen and thrown back', () => {
    it('goes nowhere while held, and on again when let go', () => {
        const body = createAvatar();
        body.go('edge');
        body.step(1);
        const at = [...body.at];
        body.hold(true);
        body.step(1);
        expect(body.at).toEqual(at);
        expect(body.pace).toBe(0);
        body.hold(false);
        body.step(1);
        expect(body.at).not.toEqual(at);
    });

    it('remembers the last landmark it passed or stood at', () => {
        const body = createAvatar();
        body.go('service-row');
        expect(body.safe).toBe('plaza:harbour');
        const passed = new Set<string>();
        for (let i = 0; i < 2000 && !body.node; i++) {
            body.step(0.05);
            passed.add(body.safe);
        }
        expect([...passed]).toEqual(['plaza:harbour', 'plaza:edge', 'plaza:service-row']);
    });

    it('is free again once put somewhere', () => {
        const body = createAvatar();
        body.hold(true);
        body.place('plaza:edge');
        expect(body.held).toBe(false);
        expect(body.safe).toBe('plaza:edge');
    });

    it('knows where it was bound when stopped, and may keep facing that way', () => {
        const body = createAvatar();
        body.go('edge');
        body.step(2);
        const heading = body.heading;
        body.stop(true);
        expect(body.heading).toBe(heading);
        expect(body.bound).toBe('plaza:edge');
    });
});

describe('told somewhere else while on the way', () => {
    it('turns for it from where it is, without being put anywhere', () => {
        const body = createAvatar();
        body.go('edge');
        run(body, 3);
        const at = [...body.at];
        expect(body.go('harbour')).toMatchObject({ ok: true });
        expect(body.at).toEqual(at);
        run(body, 30);
        expect(body.node).toBe('plaza:harbour');
    });

    it('carries on when told the same place again, no shorter and no longer', () => {
        const [once, twice] = [createAvatar(), createAvatar()];
        once.go('edge');
        twice.go('edge');
        run(once, 3);
        run(twice, 3);
        twice.go('edge', true);
        once.setRunning(true);
        run(once, 2);
        run(twice, 2);
        twice.at.forEach((v, i) => expect(v).toBeCloseTo(once.at[i], 0));
    });
});

describe('the waypoint machine', () => {
    it('is a place at a waypoint, a hop along the mesh, and a halt part way along one', () => {
        const a = createAvatar();
        expect(a.machine.state).toBe('at:plaza:harbour');
        a.go('service-row');
        // the first hop of the way
        expect(a.machine.state).toBe('along:plaza:harbour>plaza:edge');
        run(a, 3);
        expect(a.stop()).toBe(true);
        expect(a.machine.state).toBe('halted:plaza:harbour>plaza:edge');
        // turned back, it is going along the same hop the other way
        a.go('harbour');
        expect(a.machine.state).toBe('along:plaza:edge>plaza:harbour');
        run(a, 30);
        expect(a.machine.state).toBe('at:plaza:harbour');
    });

    it('goes on along each hop in turn, and stands at the waypoint it was for', () => {
        const a = createAvatar();
        const seen: string[] = [];
        a.machine.onChange(({ to }) => seen.push(to));
        a.go('service-row');
        run(a, 80);
        expect(seen.filter((s) => s.startsWith('along:'))).toEqual(['along:plaza:harbour>plaza:edge', 'along:plaza:edge>plaza:service-row']);
        expect(seen.at(-1)).toBe('at:plaza:service-row');
    });

    it('tells whoever listens of each waypoint it leaves, passes and reaches', () => {
        const a = createAvatar();
        const told: string[] = [];
        a.onWaypoint(({ kind, node }) => told.push(`${kind} ${node}`));
        a.go('service-row');
        run(a, 80);
        expect(told).toEqual(['departed plaza:harbour', 'passed plaza:edge', 'arrived plaza:service-row']);
    });

    it('is put at any waypoint from anywhere, and can only set off along a hop that exists', () => {
        const a = createAvatar();
        a.go('edge');
        run(a, 2);
        a.place('plaza:cache-market');
        expect(a.machine.state).toBe('at:plaza:cache-market');
        const graph = a.machine.graph();
        // the harbour has a hop to the edge and none to the service row: no jumping over it
        expect(graph['at:plaza:harbour']).toContain('along:plaza:harbour>plaza:edge');
        expect(graph['at:plaza:harbour']).not.toContain('along:plaza:harbour>plaza:service-row');
        expect(() => a.machine.go('along:plaza:harbour>plaza:service-row')).toThrow(/invalid/);
    });
});
