/**
 * The clients: people and programs out in the harbour using the city. Each step some
 * requests arrive (a steady average, drawn at random), of several kinds and priorities,
 * mostly reads of a few hot things. Everything it does goes in through the edge.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import type { Op, Priority } from '#lib/sims/system/messages';
import type { Random } from '#lib/sims/system/random';
import type { Result } from '#lib/sims/system/services/edge/ingress';
import type { Vv } from '#lib/sims/system/merge';

export type Request = { id: string; client: string; op: Op; priority: Priority };

const HOT = ['count:hot', 'count:hot', 'count:hot', 'count:a', 'count:b', 'count:c', 'count:d'];
const CARTS = ['cart:u1', 'cart:u2', 'cart:u3', 'cart:u4'];
const PROFILES = ['profile:u1', 'profile:u2', 'profile:u3'];
const STATUSES = ['status:web', 'status:api', 'status:batch'];
const ITEMS = ['book', 'pen', 'lamp', 'cable', 'mug'];

export type WorkloadProps = {
    random: Random;
};

export class Workload {
    /** Requests a second, on average. */
    rate = 20;
    /** Share of requests that are writes. */
    writes = 0.3;
    /** Share of writes marked as malformed for the consumers. */
    poison = 0;
    /** Share of reads that all go to one key (0 for the usual spread): a hot key. */
    skew = 0;
    private n = 0;
    private tag = 0;
    /** The versions of a profile the clients last saw. */
    private readonly seen = new Registry<Vv>({ what: 'key' });
    private readonly carts = new Registry<string[]>({ what: 'cart' });

    private readonly random: Random;

    constructor(props: WorkloadProps) {
        const { random } = props;
        this.random = random;
    }

    /** The requests arriving in `ms`: a steady average, never quite evenly spaced. */
    arrivals = (ms: number): Request[] => {
        const expected = (this.rate * ms) / 1000;
        let count = Math.floor(expected);
        if (this.random() < expected - count) count++;
        return Array.from({ length: count }, () => this.one());
    };

    /** What a client learns from an answer. */
    heard = (request: Request, result: Result) => {
        if (result.ok && request.op.kind === 'read' && result.vv && request.op.key.startsWith('profile:')) this.seen.put(request.op.key, result.vv);
    };

    private pick = <T>(items: readonly T[]) => items[Math.floor(this.random() * items.length)];

    private priority = (): Priority => {
        const r = this.random();
        return r < 0.1 ? 'critical' : r < 0.8 ? 'normal' : 'bulk';
    };

    private one = (): Request => {
        const priority = this.priority();
        const client = `c${Math.floor(this.random() * 40)}`;
        if (this.random() >= this.writes) {
            const r = this.random();
            const key =
                this.skew > 0 && this.random() < this.skew
                    ? 'count:hot'
                    : r < 0.5
                      ? this.pick(HOT)
                      : r < 0.7
                        ? this.pick(CARTS)
                        : r < 0.85
                          ? this.pick(PROFILES)
                          : this.pick(STATUSES);
            return { id: `r${this.n++}`, client, priority, op: { kind: 'read', key } };
        }
        const kind = this.random();
        const poisoned = this.random() < this.poison;
        const id = `w${this.n++}${poisoned ? '!' : ''}`;
        if (kind < 0.4)
            return {
                id,
                client,
                priority,
                op: {
                    kind: 'write',
                    key: this.random() < 0.6 ? 'count:hot' : this.pick(['count:a', 'count:b', 'count:c']),
                    write: { kind: 'increment', node: client, by: 1 }
                }
            };
        if (kind < 0.7) {
            const key = this.pick(CARTS);
            const mine = this.carts.find(key) ?? [];
            // take something out only if something was put in, naming the tags that were put
            if (mine.length && this.random() < 0.35) {
                const tag = mine.shift()!;
                this.carts.put(key, mine);
                const [element] = tag.split('#');
                return {
                    id,
                    client,
                    priority,
                    op: { kind: 'write', key, write: { kind: 'remove', element, seen: [tag] } }
                };
            }
            const element = this.pick(ITEMS);
            const tag = `${element}#${this.tag++}`;
            this.carts.put(key, [...mine, tag]);
            return {
                id,
                client,
                priority,
                op: { kind: 'write', key, write: { kind: 'add', element, tag } }
            };
        }
        if (kind < 0.9) {
            const key = this.pick(PROFILES);
            return {
                id,
                client,
                priority,
                op: {
                    kind: 'write',
                    key,
                    write: {
                        kind: 'document',
                        value: `by-${client}-${this.n}`,
                        node: client,
                        seen: this.seen.find(key) ?? {}
                    }
                }
            };
        }
        return {
            id,
            client,
            priority,
            op: {
                kind: 'write',
                key: this.pick(STATUSES),
                write: {
                    kind: 'register',
                    value: this.pick(['healthy', 'degraded', 'down']),
                    stamp: { wall: this.n, logical: 0, node: client }
                }
            }
        };
    };
}
