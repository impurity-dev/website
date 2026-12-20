/**
 * The registry resolves who someone is: it reads their profile, through a cache. It holds
 * nothing of its own, so any registry will do; it stays in its zone while it can.
 */
import type { Env } from '#lib/sims/system/env';
import { nearestFirst, zoneOf } from '#lib/sims/system/directory';
import type { Message } from '#lib/sims/system/messages';
import type { Actor, Context } from '#lib/sims/system/cluster';
import { Calls } from '#lib/sims/system/services/edge/calls';

const ASK = 450;

type Job = { from: string; id: string; req: Extract<Message, { type: 'req' }>; tries: number };

export type ServiceRegistryProps = {
    self: string;
    env: Env;
};

export class ServiceRegistry implements Actor<Message> {
    private readonly jobs = new Calls<Job>();
    private n = 0;

    readonly self: string;
    private readonly env: Env;

    constructor(props: ServiceRegistryProps) {
        const { self, env } = props;
        this.self = self;
        this.env = env;
    }

    restart = () => this.jobs.clear();

    tick = (ctx: Context<Message>) => {
        for (const [, job] of this.jobs.expired(ctx.now)) this.next(ctx, job);
    };

    receive = (ctx: Context<Message>, from: string, message: Message) => {
        if (message.type === 'req') {
            this.ask(ctx, { from, id: message.id, req: message, tries: 0 });
            return;
        }
        if (message.type !== 'res') return;
        const job = this.jobs.take(message.id);
        if (!job) return;
        if (message.ok) ctx.send(job.from, { ...message, id: job.id });
        else this.next(ctx, job);
    };

    private ask = (ctx: Context<Message>, job: Job) => {
        const caches = nearestFirst('cache', zoneOf(this.self));
        const to = caches[job.tries % caches.length];
        const id = `${this.self}/${this.n++}`;
        this.jobs.add(id, job, ctx.now + ASK);
        ctx.send(to, { ...job.req, id });
    };

    private next = (ctx: Context<Message>, job: Job) => {
        job.tries++;
        this.env.metrics.retries++;
        if (job.tries >= 3 || ctx.now >= job.req.deadline) ctx.send(job.from, { type: 'res', id: job.id, ok: false, error: 'unavailable' });
        else this.ask(ctx, job);
    };
}
