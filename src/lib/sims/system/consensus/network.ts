/**
 * The one network every machine in the city shares. A message takes longer between zones
 * than inside one, and far longer between regions; it is lost if the way is closed when it
 * leaves or while it flies, or if the far end has died; a slow machine slows everything it
 * sends or receives. Deterministic for a given random source.
 */
import { machine as machineOf, type StateMachineId, type Zone } from '#lib/sims/topology';
import type { Random } from '#lib/sims/system/random';

export const LATENCY = {
    /** Between two machines in one zone. */
    zone: 4,
    /** Between zones of one region. */
    region: 12,
    /** Between regions, each way. */
    wide: 90,
    jitter: 6,
    /** Added to every message to or from a slow machine. */
    slowPenalty: 400
} as const;

export type Packet<M> = {
    from: StateMachineId;
    to: StateMachineId;
    message: M;
    sent: number;
    arrives: number;
    seq: number;
    /** It will be lost on the way: shown until then, never delivered. */
    lost: boolean;
};

export type Status = { up: boolean; slow: boolean };

/**
 * What a network that repeats messages repeats: the data's path, which is built to be offered
 * twice (the outbox, the log's readers, the stores, the bridge). The requests and consensus
 * groups' own talk are left alone: a request path that retries without waiting would answer
 * each copy with a new round of its own, and the storm would feed itself.
 */
const REPEATED = new Set(['produce', 'produced', 'records', 'apply', 'applied', 'ship', 'shipped', 'fetch']);
const isRepeated = (message: unknown) => REPEATED.has((message as { type?: string } | null)?.type ?? '');

type Place = { zone: Zone; region: 'east' | 'west' };

/** Where a machine is, for latency and for faults. */
const placeOf = (id: StateMachineId): Place => {
    const m = machineOf(id);
    return { zone: m.zone, region: m.zone === 'w' ? 'west' : 'east' };
};

export type NetworkProps = {
    machines: readonly StateMachineId[];
    random: Random;
};

export class Network<M> {
    packets: Packet<M>[] = [];
    readonly status = new Map<StateMachineId, Status>();
    /** Zones cut off from every other zone (still joined inside). */
    readonly isolated = new Set<Zone>();
    /** The bridge between the regions is cut. */
    bridgeCut = false;
    /** Machines cut off from the rest, whatever zone they are in (a partition of a few). */
    private readonly islands = new Set<StateMachineId>();
    /** Chance a message is lost on the way, for rough weather. */
    loss = 0;
    /** Everything takes this many times as long. */
    stretch = 1;
    /** Chance a message of the data's path arrives twice. */
    duplication = 0;
    /** Milliseconds added to every hop, and to those between regions besides. */
    delay = 0;
    wideDelay = 0;
    private seq = 0;

    private readonly random: Random;

    constructor(props: NetworkProps) {
        const { machines, random } = props;
        this.random = random;
        for (const id of machines) this.status.set(id, { up: true, slow: false });
    }

    isUp = (id: StateMachineId) => this.status.get(id)?.up === true;

    /** Whether `a` can reach `b` right now. */
    /** A machine that is answering slowly. */
    isSlow = (id: StateMachineId) => this.status.get(id)?.slow === true;

    reachable = (a: StateMachineId, b: StateMachineId) => {
        if (a === b) return true;
        const [pa, pb] = [placeOf(a), placeOf(b)];
        if (this.bridgeCut && pa.region !== pb.region) return false;
        if (pa.zone !== pb.zone && (this.isolated.has(pa.zone) || this.isolated.has(pb.zone))) return false;
        if (this.islands.size && this.islands.has(a) !== this.islands.has(b)) return false;
        return true;
    };

    latency = (a: StateMachineId, b: StateMachineId) => {
        const [pa, pb] = [placeOf(a), placeOf(b)];
        const base = pa.region !== pb.region ? LATENCY.wide : pa.zone !== pb.zone ? LATENCY.region : LATENCY.zone;
        const slow = [a, b].filter((id) => this.status.get(id)?.slow).length;
        const extra = this.delay + (pa.region !== pb.region ? this.wideDelay : 0);
        return (base + this.random() * LATENCY.jitter) * this.stretch + extra + slow * LATENCY.slowPenalty;
    };

    /** Told of every message sent, for those who only watch. */
    observe: ((now: number, from: StateMachineId, to: StateMachineId, message: M) => void) | undefined;
    /** Told of every packet as it is sent, with its flight, for those who draw it. */
    watch: ((packet: Packet<M>) => void) | undefined;

    send = (now: number, from: StateMachineId, to: StateMachineId, message: M) => {
        if (!this.isUp(from)) return;
        this.observe?.(now, from, to, message);
        const copies = this.duplication > 0 && isRepeated(message) && this.random() < this.duplication ? 2 : 1;
        for (let copy = 0; copy < copies; copy++) {
            const packet: Packet<M> = {
                from,
                to,
                message,
                sent: now,
                arrives: now + this.latency(from, to),
                seq: this.seq++,
                lost: !this.reachable(from, to) || this.random() < this.loss
            };
            this.packets.push(packet);
            this.watch?.(packet);
        }
    };

    /** Messages due by `now`, in the order they arrive; those lost on the way are dropped. */
    due = (now: number): Packet<M>[] => {
        if (!this.packets.some((p) => p.arrives <= now)) return [];
        const due = this.packets.filter((p) => p.arrives <= now);
        this.packets = this.packets.filter((p) => p.arrives > now);
        due.sort((a, b) => a.arrives - b.arrives || a.seq - b.seq);
        // also lost if the way closed, or the far end died, while it was in flight
        return due.filter((p) => !p.lost && this.isUp(p.to) && this.reachable(p.from, p.to));
    };

    // ── faults ─────────────────────────────────────────────────────────────────

    setUp = (id: StateMachineId, up: boolean) => void (this.status.get(id)!.up = up);
    setSlow = (id: StateMachineId, slow: boolean) => void (this.status.get(id)!.slow = slow);

    /** Cut `zone` off from the other zones. */
    isolate = (zone: Zone) => void this.isolated.add(zone);
    /** The machines cut off from all the others. */
    get cutOff(): StateMachineId[] {
        return [...this.islands];
    }
    /** Cut some machines off from all the others. */
    island = (ids: readonly StateMachineId[]) => {
        this.islands.clear();
        ids.forEach((id) => this.islands.add(id));
    };
    cutBridge = (cut = true) => void (this.bridgeCut = cut);

    heal = () => {
        this.isolated.clear();
        this.islands.clear();
        this.bridgeCut = false;
    };

    get faulty() {
        return (
            this.isolated.size > 0 ||
            this.islands.size > 0 ||
            this.bridgeCut ||
            this.loss > 0 ||
            this.duplication > 0 ||
            this.delay > 0 ||
            this.wideDelay > 0 ||
            this.stretch !== 1 ||
            [...this.status.values()].some((s) => !s.up || s.slow)
        );
    }
}
