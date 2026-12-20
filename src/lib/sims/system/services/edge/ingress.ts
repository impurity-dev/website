/**
 * The edge: where clients arrive. It limits how much it takes (a token bucket per priority,
 * so one noisy kind of client cannot crowd out the others), sends each request to a gateway
 * (a registry for a profile read), and answers the client when the answer comes or the time
 * allowed has run out. A request with no answer in a while is sent again to another
 * gateway under the same id, which is safe because everything downstream takes an id once.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import type { Env } from '#lib/sims/system/env';
import { nearestFirst, zoneOf } from '#lib/sims/system/directory';
import type { Message, Op, Priority } from '#lib/sims/system/messages';
import type { Actor, Context } from '#lib/sims/system/cluster';
import { Calls } from './calls';

export const EDGE = {
    /** How long a client waits in all. */
    deadline: 2500,
    /** Before trying another gateway. */
    ask: 1000,
    /** Requests a second one edge machine will take of each priority, and its burst. */
    rate: { critical: 60, normal: 40, bulk: 14 } as Record<Priority, number>,
    burst: 12
} as const;

type Open = {
    op: Op;
    priority: Priority;
    started: number;
    deadline: number;
    tries: number;
    client: string;
    /** The name the request is followed under, if it is being followed. */
    trace?: string;
    /** Told to the client when it is over. */
    done: (result: Result) => void;
};
export type Result = {
    ok: boolean;
    error?: string;
    value?: string;
    vv?: Record<string, number>;
    stale?: boolean;
};

export type IngressProps = {
    self: string;
    env: Env;
};

export class Ingress implements Actor<Message> {
    private readonly calls = new Calls<{ id: string }>();
    private readonly open = new Registry<Open>({ what: 'call' });
    private readonly tokens: Record<Priority, number> = {
        critical: EDGE.burst,
        normal: EDGE.burst,
        bulk: EDGE.burst
    };
    private lastRefill = 0;

    readonly self: string;
    private readonly env: Env;

    constructor(props: IngressProps) {
        const { self, env } = props;
        this.self = self;
        this.env = env;
    }

    restart = () => {
        // the client sees a closed connection
        for (const [, o] of this.open) o.done({ ok: false, error: 'unavailable' });
        this.open.clear();
        this.calls.clear();
    };

    tick = (ctx: Context<Message>) => {
        const dt = (ctx.now - this.lastRefill) / 1000;
        this.lastRefill = ctx.now;
        for (const p of Object.keys(this.tokens) as Priority[]) this.tokens[p] = Math.min(EDGE.burst, this.tokens[p] + EDGE.rate[p] * dt);
        for (const [, { id }] of this.calls.expired(ctx.now)) {
            const o = this.open.find(id);
            if (!o) continue;
            if (ctx.now >= o.deadline) this.finish(ctx, id, { ok: false, error: 'timeout' });
            else this.send(ctx, id, o);
        }
        for (const [id, o] of this.open) {
            if (ctx.now >= o.deadline) this.finish(ctx, id, { ok: false, error: 'timeout' });
        }
    };

    /** A client arrives. */
    accept = (ctx: Context<Message>, id: string, client: string, op: Op, priority: Priority, done: (result: Result) => void, trace?: string) => {
        if (this.tokens[priority] < 1) {
            this.env.metrics.limited++;
            this.env.metrics.record({
                id,
                priority,
                kind: op.kind,
                ok: false,
                error: 'limited',
                stale: false,
                ms: 0,
                at: ctx.now
            });
            done({ ok: false, error: 'limited' });
            return;
        }
        this.tokens[priority]--;
        const open: Open = {
            op,
            priority,
            client,
            trace,
            started: ctx.now,
            deadline: ctx.now + EDGE.deadline,
            tries: 0,
            done
        };
        this.open.put(id, open);
        this.send(ctx, id, open);
    };

    private send = (ctx: Context<Message>, id: string, o: Open) => {
        const profile = o.op.kind === 'read' && o.op.key.startsWith('profile:');
        const targets = nearestFirst(profile ? 'registry' : 'gateway', zoneOf(this.self));
        const to = targets[o.tries++ % targets.length];
        this.calls.add(`${id}#${o.tries}`, { id }, ctx.now + EDGE.ask);
        ctx.send(to, {
            type: 'req',
            id,
            op: o.op,
            priority: o.priority,
            deadline: o.deadline,
            client: o.client,
            trace: o.trace
        });
    };

    receive = (ctx: Context<Message>, _from: string, message: Message) => {
        if (message.type !== 'res') return;
        if (!this.open.has(message.id)) return;
        this.finish(ctx, message.id, {
            ok: message.ok,
            error: message.error,
            value: message.value,
            vv: message.vv,
            stale: message.stale
        });
    };

    private finish = (ctx: Context<Message>, id: string, result: Result) => {
        const o = this.open.find(id);
        if (!o) return;
        this.open.delete(id);
        this.env.metrics.record({
            id,
            priority: o.priority,
            kind: o.op.kind,
            ok: result.ok,
            error: result.error,
            stale: !!result.stale,
            ms: ctx.now - o.started,
            at: ctx.now
        });
        if (result.ok && o.op.kind === 'write') this.env.audit.record(id, o.op.key, o.op.write);
        o.done(result);
    };
}
