/**
 * The gateway stands in front of the platform. What it does to keep a bad moment from
 * becoming a bad hour:
 *
 * - **Timeouts and retries with backoff.** A request that gets no answer is tried on another
 *   platform instance after a wait that doubles each time and is drawn at random up to that
 *   (full jitter), so retries do not arrive together.
 * - **A circuit breaker per instance.** After enough failures in a row it stops sending there,
 *   then lets one probe through to see if it has recovered.
 * - **Shedding by priority.** When too much is in flight it turns away the least important
 *   work first (bulk, then normal) and critical work last.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import type { Env } from '#lib/sims/system/env';
import { nearestFirst, zoneOf } from '#lib/sims/system/directory';
import type { Message, Priority } from '#lib/sims/system/messages';
import type { Actor, Context } from '#lib/sims/system/cluster';
import { Calls } from './calls';

export const GATEWAY = {
    /** Requests it will have in flight at once. */
    capacity: 60,
    /** The share of capacity at which each priority starts being turned away. */
    shedAt: { bulk: 0.6, normal: 0.85, critical: 1 } as Record<Priority, number>,
    ask: 800,
    backoffBase: 120,
    backoffCap: 1500,
    breakAfter: 5,
    breakFor: 2000
} as const;

/** Whether work of this priority is turned away at this load. Never true for a higher priority while a lower one is let in. */
export const sheds = (priority: Priority, load: number) => load >= GATEWAY.shedAt[priority];

type Req = Extract<Message, { type: 'req' }>;
type Job = { from: string; req: Req; tries: number; to: string; tried: Set<string> };
type Breaker = { fails: number; openUntil: number; probing: boolean };

export type GatewayProps = {
    self: string;
    env: Env;
};

export class Gateway implements Actor<Message> {
    private readonly jobs = new Calls<Job>();
    private readonly waiting: { at: number; job: Job }[] = [];
    private readonly breakers = new Registry<Breaker>({ what: 'breaker' });

    readonly self: string;
    private readonly env: Env;

    constructor(props: GatewayProps) {
        const { self, env } = props;
        this.self = self;
        this.env = env;
    }

    restart = () => {
        this.jobs.clear();
        this.waiting.length = 0;
        this.breakers.clear();
    };

    get inFlight() {
        return this.jobs.size + this.waiting.length;
    }

    tick = (ctx: Context<Message>) => {
        for (const [, job] of this.jobs.expired(ctx.now)) this.failed(ctx, job);
        while (this.waiting.length && this.waiting[0].at <= ctx.now) this.send(ctx, this.waiting.shift()!.job);
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        if (message.type === 'req') return this.admit(ctx, from, message);
        if (message.type !== 'res') return;
        const job = this.jobs.take(message.id);
        if (!job) return;
        const breaker = this.breaker(job.to);
        if (message.ok || message.error === 'shed') {
            breaker.fails = 0;
            breaker.probing = false;
            ctx.send(job.from, { ...message, id: job.req.id });
        } else this.failed(ctx, job);
    };

    private breaker = (id: string) => {
        let b = this.breakers.find(id);
        if (!b) this.breakers.put(id, (b = { fails: 0, openUntil: 0, probing: false }));
        return b;
    };

    private admit = (ctx: Context<Message>, from: string, req: Req) => {
        const load = this.inFlight / GATEWAY.capacity;
        const { priority } = req;
        if (sheds(priority, load)) {
            // the check that the order is kept: nothing important is turned away while there is room
            this.env.safety.check(
                'shed-in-order',
                priority === 'critical' ? load >= 1 : load >= GATEWAY.shedAt[priority],
                () => `${this.self} shed ${priority} work at ${Math.round(load * 100)}% load`
            );
            this.env.metrics.shed[priority]++;
            ctx.log('shed', `${this.self} turned away ${priority} work at ${Math.round(load * 100)}% load`);
            ctx.send(from, { type: 'res', id: req.id, ok: false, error: 'shed' });
            return;
        }
        this.env.safety.check(
            'shed-in-order',
            load < GATEWAY.shedAt[priority] || priority === 'critical',
            () => `${this.self} let in ${priority} work at ${Math.round(load * 100)}% load`
        );
        this.send(ctx, { from, req, tries: 0, to: '', tried: new Set() });
    };

    /** The instance to try: close, not recently failing, not already tried if another will do. */
    private pick = (ctx: Context<Message>, job: Job) => {
        const all = nearestFirst('platform', zoneOf(this.self));
        const usable = all.filter((id) => {
            const b = this.breaker(id);
            return b.openUntil <= ctx.now && !b.probing;
        });
        // every breaker open: let the least recently opened probe through
        const open = [...all].sort((a, b) => this.breaker(a).openUntil - this.breaker(b).openUntil);
        const pool = usable.length ? usable : open.slice(0, 1);
        return pool.find((id) => !job.tried.has(id)) ?? pool[job.tries % pool.length];
    };

    private send = (ctx: Context<Message>, job: Job) => {
        if (ctx.now >= job.req.deadline) return;
        job.to = this.pick(ctx, job);
        job.tried.add(job.to);
        const breaker = this.breaker(job.to);
        if (breaker.openUntil > ctx.now || breaker.fails >= GATEWAY.breakAfter) breaker.probing = true;
        // the same id on every try: whatever is downstream takes a request once
        this.jobs.add(job.req.id, job, ctx.now + GATEWAY.ask);
        ctx.send(job.to, job.req);
    };

    private failed = (ctx: Context<Message>, job: Job) => {
        const breaker = this.breaker(job.to);
        breaker.probing = false;
        if (++breaker.fails >= GATEWAY.breakAfter && breaker.openUntil <= ctx.now) {
            breaker.openUntil = ctx.now + GATEWAY.breakFor;
            this.env.metrics.breakerOpened++;
            ctx.log('request', `${this.self} stops sending to ${job.to}: ${breaker.fails} failures in a row`);
        } else if (breaker.fails >= GATEWAY.breakAfter) breaker.openUntil = ctx.now + GATEWAY.breakFor;
        job.tries++;
        const wait = ctx.random() * Math.min(GATEWAY.backoffCap, GATEWAY.backoffBase * 2 ** job.tries);
        if (ctx.now + wait >= job.req.deadline) {
            ctx.send(job.from, { type: 'res', id: job.req.id, ok: false, error: 'timeout' });
            return;
        }
        this.env.metrics.retries++;
        this.waiting.push({ at: ctx.now + wait, job });
        this.waiting.sort((a, b) => a.at - b.at);
    };
}
