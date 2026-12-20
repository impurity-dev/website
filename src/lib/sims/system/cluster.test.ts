import { describe, expect, it } from 'vitest';
import { MACHINES } from '#lib/sims/topology';
import { LATENCY, Network } from '#lib/sims/system/consensus/network';
import { STEP, Cluster, type Actor } from './cluster';

type M = { n: number };

/** Answers every message once with the same number plus one, and counts what it hears. */
const echo = (heard: number[]): Actor<M> => ({
    receive: (ctx, from, m) => {
        heard.push(m.n);
        if (m.n < 3) ctx.send(from, { n: m.n + 1 });
    }
});

describe('the shared network', () => {
    // a source with no jitter: always the least value
    const net = () => new Network<M>({ machines: MACHINES.map((m) => m.id), random: () => 0 });

    it('is slower between zones than inside one, and slowest between regions', () => {
        const n = net();
        expect(n.latency('ingress-a', 'registry-a')).toBe(LATENCY.zone);
        expect(n.latency('ingress-a', 'gateway-b')).toBe(LATENCY.region);
        expect(n.latency('relay-a', 'mirror-w')).toBe(LATENCY.wide);
    });

    it('cuts a zone off from the others but not from itself', () => {
        const n = net();
        n.isolate('b');
        expect(n.reachable('ingress-b', 'gateway-b')).toBe(true);
        expect(n.reachable('ingress-a', 'ingress-b')).toBe(false);
        expect(n.reachable('ingress-a', 'ingress-c')).toBe(true);
        n.heal();
        expect(n.reachable('ingress-a', 'ingress-b')).toBe(true);
    });

    it('cuts the bridge between regions and nothing else', () => {
        const n = net();
        n.cutBridge();
        expect(n.reachable('relay-a', 'mirror-w')).toBe(false);
        expect(n.reachable('relay-a', 'gateway-b')).toBe(true);
    });

    it('loses a message when the far end dies while it flies, or the way closes', () => {
        const n = net();
        n.send(0, 'ingress-a', 'gateway-b', { n: 1 });
        n.setUp('gateway-b', false);
        expect(n.due(100)).toHaveLength(0);
        n.setUp('gateway-b', true);
        n.send(100, 'ingress-a', 'gateway-b', { n: 2 });
        n.isolate('b');
        expect(n.due(200)).toHaveLength(0);
    });

    it('does not send from a dead machine', () => {
        const n = net();
        n.setUp('ingress-a', false);
        n.send(0, 'ingress-a', 'gateway-b', { n: 1 });
        expect(n.packets).toHaveLength(0);
    });

    it('slows every message to or from a slow machine', () => {
        const n = net();
        n.setSlow('gateway-b', true);
        expect(n.latency('ingress-a', 'gateway-b')).toBe(LATENCY.region + LATENCY.slowPenalty);
        expect(n.latency('ingress-a', 'gateway-c')).toBe(LATENCY.region);
    });
});

describe('the world', () => {
    it('delivers messages in order and ticks only machines that are up', () => {
        const w = new Cluster<M>({ seed: 1 });
        const heard: number[] = [];
        const ticks = new Map<string, number>();
        for (const id of ['ingress-a', 'ingress-b']) {
            w.install(id, {
                ...echo(heard),
                tick: () => void ticks.set(id, (ticks.get(id) ?? 0) + 1)
            });
        }
        w.kill('ingress-b');
        w.network.send(0, 'ingress-a', 'ingress-a', { n: 0 });
        w.run(200);
        expect(heard).toEqual([0, 1, 2, 3]);
        expect(ticks.get('ingress-a')).toBe(200 / STEP);
        expect(ticks.get('ingress-b')).toBeUndefined();
    });

    it('brings a machine back with only what its actor kept on disk', () => {
        const w = new Cluster<M>({ seed: 1 });
        let restarts = 0;
        w.install('ingress-a', { restart: () => restarts++ });
        w.kill('ingress-a');
        w.restart('ingress-a');
        w.restart('ingress-a');
        expect(restarts).toBe(1);
        expect(w.isUp('ingress-a')).toBe(true);
    });

    it('loses a whole zone and restores it', () => {
        const w = new Cluster<M>({ seed: 1 });
        w.killZone('c');
        expect(MACHINES.filter((m) => m.zone === 'c').every((m) => !w.isUp(m.id))).toBe(true);
        expect(MACHINES.filter((m) => m.zone !== 'c').every((m) => w.isUp(m.id))).toBe(true);
        w.restoreZone('c');
        expect(w.machines.every((id) => w.isUp(id))).toBe(true);
    });

    it('runs the same way twice for one seed, and differently for another', () => {
        const trace = (seed: number) => {
            const w = new Cluster<M>({ seed });
            for (let i = 0; i < 20; i++) w.network.send(0, 'ingress-a', 'gateway-b', { n: i });
            // the exact arrival times, which the steps would round
            return w.network.packets.map((p) => p.arrives).join(',');
        };
        expect(trace(5)).toBe(trace(5));
        expect(trace(5)).not.toBe(trace(6));
    });

    it('repairs every fault', () => {
        const w = new Cluster<M>({ seed: 1 });
        w.killZone('a');
        w.isolate('b');
        w.cutBridge();
        w.slow('ingress-c');
        w.repair();
        expect(w.network.faulty).toBe(false);
    });

    it('runs scheduled things at their time', () => {
        const w = new Cluster<M>({ seed: 1 });
        const at: number[] = [];
        w.at(100, () => at.push(w.now));
        w.run(300);
        expect(at).toEqual([100]);
    });
});

describe('the wires of a cluster', () => {
    it('are the network it is handed, so a test can drop or delay what is sent', () => {
        const net = new Network<M>({ machines: MACHINES.map((m) => m.id), random: () => 0 });

        expect(new Cluster<M>({ network: net as Network<unknown> }).network).toBe(net);
        expect(new Cluster<M>().network).toBeInstanceOf(Network);
    });
});
