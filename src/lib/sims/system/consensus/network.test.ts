import { describe, expect, it } from 'vitest';
import { MACHINES, type StateMachineId } from '#lib/sims/topology';
import { LATENCY, Network } from './network';
import { seeded } from '#lib/sims/system/random';

const ids = MACHINES.map((m) => m.id);
const inZone = (zone: string) => MACHINES.filter((m) => m.zone === zone).map((m) => m.id);
const [a1, a2] = inZone('a') as StateMachineId[];
const [b1] = inZone('b') as StateMachineId[];
const [w1] = inZone('w') as StateMachineId[];
const make = () => new Network<{ type: string }>({ machines: ids, random: seeded(1) });

describe('Network latency', () => {
    it('takes longer between zones than within one, and longer still between regions', () => {
        const net = make();

        expect(net.latency(a1, a2)).toBeLessThan(net.latency(a1, b1));
        expect(net.latency(a1, b1)).toBeLessThan(net.latency(a1, w1));
        expect(net.latency(a1, a2)).toBeGreaterThanOrEqual(LATENCY.zone);
    });

    it('adds a penalty for a slow machine, and stretches and delays everything', () => {
        const net = make();
        const base = net.latency(a1, a2);
        net.setSlow(a1, true);
        expect(net.latency(a1, a2)).toBeGreaterThan(base + LATENCY.slowPenalty - LATENCY.jitter);
        net.setSlow(a1, false);
        net.stretch = 3;
        expect(net.latency(a1, a2)).toBeGreaterThan(base * 2);
        net.stretch = 1;
        net.delay = 50;
        expect(net.latency(a1, a2)).toBeGreaterThan(base + 40);
    });
});

describe('Network delivery', () => {
    it('delivers a message once it is due, in order of arrival, and not before', () => {
        const net = make();
        net.send(0, a1, a2, { type: 'one' });
        net.send(0, a1, b1, { type: 'two' });

        expect(net.due(1)).toEqual([]);
        expect(net.due(10_000).map((p) => p.message.type)).toEqual(['one', 'two']);
        expect(net.due(20_000)).toEqual([]);
    });

    it('sends nothing from a machine that is down, and loses what is sent to one that dies', () => {
        const net = make();
        net.setUp(a1, false);
        net.send(0, a1, a2, { type: 'x' });
        expect(net.packets).toHaveLength(0);
        net.send(0, a2, a1, { type: 'y' });
        net.setUp(a1, true);
        net.send(0, a2, a1, { type: 'z' });
        net.setUp(a1, false);

        expect(net.due(10_000)).toEqual([]);
    });

    it('tells those who watch of every message sent', () => {
        const net = make();
        const seen: string[] = [];
        net.observe = (_, __, ___, m) => seen.push(m.type);
        net.send(0, a1, a2, { type: 'x' });

        expect(seen).toEqual(['x']);
    });

    it('repeats only the data’s path, by the chance it is told', () => {
        const net = make();
        net.duplication = 1;
        net.send(0, a1, a2, { type: 'produce' });
        net.send(0, a1, a2, { type: 'req' });

        expect(net.packets.map((p) => p.message.type)).toEqual(['produce', 'produce', 'req']);
    });
});

describe('Network faults', () => {
    it('cuts a zone off from the others but not from itself, and heals', () => {
        const net = make();
        net.isolate('a');

        expect(net.reachable(a1, a2)).toBe(true);
        expect(net.reachable(a1, b1)).toBe(false);
        expect(net.faulty).toBe(true);
        net.heal();
        expect(net.reachable(a1, b1)).toBe(true);
        expect(net.faulty).toBe(false);
    });

    it('cuts the bridge between regions only', () => {
        const net = make();
        net.cutBridge();

        expect(net.reachable(a1, b1)).toBe(true);
        expect(net.reachable(a1, w1)).toBe(false);
    });

    it('cuts some machines off from all the others', () => {
        const net = make();
        net.island([a1, b1]);

        expect(net.reachable(a1, b1)).toBe(true);
        expect(net.reachable(a1, a2)).toBe(false);
        expect(net.cutOff).toEqual([a1, b1]);
    });

    it('loses a message that was cut off as it left, even when the way later opens', () => {
        const net = make();
        net.isolate('a');
        net.send(0, a1, b1, { type: 'x' });
        net.heal();

        expect(net.due(10_000)).toEqual([]);
    });

    it('is not faulty when all is well, and is when a machine is down or slow', () => {
        const net = make();
        expect(net.faulty).toBe(false);
        net.setSlow(a1, true);
        expect(net.faulty).toBe(true);
    });
});
