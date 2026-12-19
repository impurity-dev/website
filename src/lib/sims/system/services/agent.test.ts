import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import type { Message } from '#lib/sims/system/messages';
import { Agent } from './agent';
import { ORCH } from './orchestrator';

const orders = (extra: Partial<Extract<Message, { type: 'orders' }>> = {}): Message =>
    ({ type: 'orders', cordoned: false, jobs: [], instances: [], revision: 1, ...extra }) as Message;
const make = () => {
    const env = new Env();
    return { env, agent: new Agent({ self: 'worker-a-1', env }), ...stubContext('worker-a-1') };
};

describe('Agent', () => {
    it('tells every member of the control plane it is alive, once a beat', () => {
        const { agent, ctx, sent, at } = make();
        at(ORCH.beat);
        agent.tick(ctx);
        const first = sent.length;
        agent.tick(ctx);

        expect(first).toBeGreaterThan(0);
        expect(sent.every((s) => s.message.type === 'beat' && s.message.node === 'worker-a-1')).toBe(true);
        expect(sent).toHaveLength(first);
        expect(agent.lastBeat).toBe(ORCH.beat);
    });

    it('runs the jobs it is ordered to and reports each done with the epoch it was given', () => {
        const { agent, ctx, sent, at } = make();
        agent.receive(ctx, 'control-a', orders({ jobs: [{ name: 'j1', epoch: 4 }] } as never));
        expect(agent.running.has('j1')).toBe(true);
        at(ORCH.jobRun + ORCH.beat);
        agent.tick(ctx);

        const done = sent.find((s) => s.message.type === 'job-done');
        expect(done?.message).toMatchObject({ name: 'j1', epoch: 4, node: 'worker-a-1' });
    });

    it('drops a job the orders stop naming, or name at another epoch', () => {
        const { agent, ctx } = make();
        agent.receive(ctx, 'control-a', orders({ jobs: [{ name: 'j1', epoch: 4 }] } as never));
        agent.receive(ctx, 'control-a', orders({ jobs: [{ name: 'j1', epoch: 5 }] } as never));
        expect(agent.running.find('j1')?.epoch).toBe(5);
        agent.receive(ctx, 'control-a', orders({ jobs: [] }));

        expect(agent.running.has('j1')).toBe(false);
    });

    it('turns away requests while cordoned, saying so, and takes them otherwise', () => {
        const { agent, ctx, sent } = make();
        const req: Message = { type: 'req', id: 'r', op: { kind: 'read', key: 'k' }, priority: 'normal', deadline: 9, client: 'c' };
        expect(agent.intercept(ctx, 'gateway-a', req)).toBe(false);
        agent.receive(ctx, 'control-a', orders({ cordoned: true }));

        expect(agent.intercept(ctx, 'gateway-a', req)).toBe(true);
        expect(sent.at(-1)).toMatchObject({ to: 'gateway-a', message: { ok: false, error: 'unavailable' } });
        expect(agent.intercept(ctx, 'gateway-a', { type: 'beat', node: 'x' })).toBe(false);
    });

    it('starts the instances it is ordered to run, and reports them in its beat', () => {
        const { agent, ctx, sent, at } = make();
        agent.receive(ctx, 'control-a', orders({ instances: [{ name: 'web-1', app: 'web', version: 'v1' }] } as never));
        at(ORCH.beat);
        agent.tick(ctx);
        const beat = sent.find((s) => s.message.type === 'beat')!.message as Extract<Message, { type: 'beat' }>;

        expect(beat.instances?.map((i) => i.name)).toEqual(['web-1']);
    });

    it('counts restarts of a version that crashes, and forgets all on a power cut', () => {
        const { agent, ctx, at, env } = make();
        env.broken.add('web/v1');
        agent.receive(ctx, 'control-a', orders({ instances: [{ name: 'web-1', app: 'web', version: 'v1' }] } as never));
        at(5000);
        agent.tick(ctx);
        expect(env.metrics.restarts).toBe(1);
        agent.restart();

        expect(agent.containers.report()).toEqual([]);
        expect(agent.cordoned).toBe(false);
    });
});
