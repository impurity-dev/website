/**
 * The platform works: the services that do the actual work of a request. A read goes to a
 * cache (the nearest first), and to the ledger itself only if every cache fails. A write
 * goes to the shard's leader, found by trying and by being told, and is made again with the
 * same id if no answer comes: the ledger takes a repeated id once, so retrying is safe. When
 * a write has taken effect the caches are told to forget the key.
 */
import { construct, type Make } from '#lib/core/make';
import type { Env } from '#lib/sims/system/env';
import { idsOf, ledgerMembers, nearestFirst, zoneOf } from '#lib/sims/system/directory';
import type { Message } from '#lib/sims/system/messages';
import type { Actor, Context } from '#lib/sims/system/cluster';
import { Calls } from './calls';
import { Router } from './router';

export const PLATFORM = { cacheAsk: 450, ledgerAsk: 700 } as const;

type Req = Extract<Message, { type: 'req' }>;
type Job = { from: string; req: Req; tries: number; stage: 'cache' | 'ledger' };

export type PlatformProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    self: string;
    env: Env;
};

export class Platform implements Actor<Message> {
    protected readonly make: Make;
    private readonly jobs = new Calls<Job>();
    private readonly hints = new Map<number, string>();
    private readonly router: InstanceType<typeof Router>;
    private n = 0;

    readonly self: string;
    private readonly env: Env;

    constructor(props: PlatformProps) {
        this.make = props.make ?? construct;
        this.router = this.make(Router);
        const { self, env } = props;
        this.self = self;
        this.env = env;
    }

    restart = () => {
        this.jobs.clear();
        this.hints.clear();
        this.router.clear();
    };

    tick = (ctx: Context<Message>) => {
        for (const [, job] of this.jobs.expired(ctx.now)) {
            this.hints.delete(this.router.shardOf(job.req.op.key));
            this.retry(ctx, job);
        }
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        if (message.type === 'req') {
            this.start(ctx, {
                from,
                req: message,
                tries: 0,
                stage: message.op.kind === 'read' ? 'cache' : 'ledger'
            });
            return;
        }
        if (message.type !== 'res') return;
        const job = this.jobs.take(message.id);
        if (!job) return;
        if (message.ok) return this.done(ctx, job, message);
        if (message.error === 'moved' && message.shard !== undefined) this.router.moved(job.req.op.key, message.shard);
        if (message.leader) this.hints.set(this.router.shardOf(job.req.op.key), message.leader);
        this.retry(ctx, job);
    };

    private start = (ctx: Context<Message>, job: Job) => {
        if (ctx.now >= job.req.deadline) return;
        const { req } = job;
        // a write keeps its id all the way: the ledger takes a repeated id once
        const id = req.op.kind === 'write' ? req.id : `${this.self}/${this.n++}`;
        if (job.stage === 'cache') {
            const caches = nearestFirst('cache', zoneOf(this.self));
            this.jobs.add(id, job, ctx.now + PLATFORM.cacheAsk);
            ctx.send(caches[job.tries % caches.length], { ...req, id });
            return;
        }
        const members = ledgerMembers(this.router.shardOf(req.op.key));
        const to = this.hints.get(this.router.shardOf(req.op.key)) ?? members[job.tries % members.length];
        this.jobs.add(id, job, ctx.now + PLATFORM.ledgerAsk);
        ctx.send(to, { ...req, id });
    };

    private retry = (ctx: Context<Message>, job: Job) => {
        job.tries++;
        this.env.metrics.retries++;
        if (job.stage === 'cache' && job.tries >= idsOf('cache').length) {
            // every cache failed: go to the source
            job.stage = 'ledger';
            job.tries = 0;
        }
        if (ctx.now >= job.req.deadline) return;
        this.start(ctx, job);
    };

    private done = (ctx: Context<Message>, job: Job, res: Extract<Message, { type: 'res' }>) => {
        if (job.req.op.kind === 'write') {
            for (const cache of idsOf('cache')) ctx.send(cache, { type: 'invalidate', key: job.req.op.key });
        }
        ctx.send(job.from, { ...res, id: job.req.id });
    };
}
