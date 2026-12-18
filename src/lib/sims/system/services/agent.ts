/**
 * The node agent: one beside every machine. It tells the control plane it is alive (and what
 * it is running), does what the leader's orders say (take part or stand aside; run a job; run
 * these instances), and tells it when a job is done, naming the epoch it was given. Cut off
 * from the control plane it carries on as it was told last; a machine that lost power comes
 * back knowing nothing until it is told.
 */
import { construct, type Make } from '#lib/core/make';
import { Registry } from '#lib/core/registry';
import { idsOf } from '#lib/sims/system/directory';
import type { Env } from '#lib/sims/system/env';
import type { Network } from '#lib/sims/system/network';
import type { Message } from '#lib/sims/system/messages';
import type { Actor, Context } from '#lib/sims/system/cluster';
import { Containers } from './containers';
import { ORCH } from './orchestrator';

type Running = { epoch: number; doneAt: number; startedAt: number };

export type AgentProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    self: string;
    env?: Env;
    /** The network the machine is on: it says whether the machine is answering slowly. */
    network?: Pick<Network<Message>, 'isSlow'>;
};

export class Agent implements Actor<Message> {
    protected readonly make: Make;
    cordoned = false;
    /** When this machine last told the control plane it was alive. */
    lastBeat = -Infinity;
    readonly running = new Registry<Running>({ what: 'job' });
    /** The apps' instances this machine runs. */
    readonly containers: InstanceType<typeof Containers>;
    private beatAt = 0;
    private readonly control = idsOf('control');

    readonly self: string;
    private readonly env: Env | undefined;
    private readonly network: Pick<Network<Message>, 'isSlow'> | undefined;

    constructor(props: AgentProps) {
        this.make = props.make ?? construct;
        this.containers = this.make(Containers);
        const { self, env, network } = props;
        this.self = self;
        this.env = env;
        this.network = network;
    }

    restart = () => {
        this.cordoned = false;
        this.running.clear();
        this.containers.reset();
        this.beatAt = 0;
        this.lastBeat = -Infinity;
    };

    tick = (ctx: Context<Message>) => {
        const broken = this.env?.broken;
        const restarts = this.containers.tick(ctx.now, (app, version) => broken?.has(`${app}/${version}`) ?? false, this.network?.isSlow(this.self) ? 3 : 1);
        if (this.env) this.env.metrics.restarts += restarts;
        if (ctx.now - this.beatAt >= ORCH.beat) {
            this.beatAt = ctx.now;
            this.lastBeat = ctx.now;
            const instances = this.containers.report();
            for (const to of this.control) ctx.send(to, { type: 'beat', node: this.self, instances });
        }
        for (const [name, job] of this.running) {
            if (ctx.now < job.doneAt) continue;
            // asked again each beat until the orders stop naming it
            job.doneAt = ctx.now + ORCH.beat;
            for (const to of this.control) ctx.send(to, { type: 'job-done', name, epoch: job.epoch, node: this.self });
        }
    };

    /** A cordoned machine takes no work: it says so, and the caller tries elsewhere. */
    intercept = (ctx: Context<Message>, from: string, message: Message) => {
        if (!this.cordoned || message.type !== 'req') return false;
        ctx.send(from, { type: 'res', id: message.id, ok: false, error: 'unavailable' });
        return true;
    };

    receive = (ctx: Context<Message>, _from: string, message: Message) => {
        if (message.type !== 'orders') return;
        this.cordoned = message.cordoned;
        this.containers.sync(ctx.now, message.revision, message.instances);
        const wanted = new Map(message.jobs.map((j) => [j.name, j.epoch]));
        for (const [name, job] of this.running) if (wanted.get(name) !== job.epoch) this.running.delete(name);
        for (const [name, epoch] of wanted)
            if (!this.running.has(name))
                this.running.put(name, {
                    epoch,
                    doneAt: ctx.now + ORCH.jobRun,
                    startedAt: ctx.now
                });
    };
}
