import { describe, expect, it } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import type { Message, Priority } from '#lib/sims/system/messages';
import { Gateway, GATEWAY, sheds } from './gateway';

const req = (id: string, priority: Priority = 'normal', deadline = 99_999): Message => ({ type: 'req', id, op: { kind: 'read', key: 'k' }, priority, deadline, client: 'c' });
const make = (random = () => 0.5) => {
    const env = new Env();
    return { env, gateway: new Gateway({ self: 'gateway-a', env }), ...stubContext('gateway-a', 0, random) };
};
const platforms = (sent: { to: string; message: Message }[]) => sent.filter((s) => s.to.startsWith('platform'));

describe('sheds', () => {
    it('turns away bulk first, then normal, critical only when full', () => {
        expect([sheds('bulk', 0.5), sheds('bulk', 0.6)]).toEqual([false, true]);
        expect([sheds('normal', 0.7), sheds('normal', 0.85)]).toEqual([false, true]);
        expect([sheds('critical', 0.99), sheds('critical', 1)]).toEqual([false, true]);
    });
});

describe('Gateway', () => {
    it('sends a request to a platform instance in its zone, and passes the answer back under the first id', () => {
        const { gateway, ctx, sent } = make();
        gateway.receive(ctx, 'ingress-a', req('r1'));

        expect(platforms(sent)[0].to).toMatch(/^platform-a/);
        gateway.receive(ctx, 'platform-a', { type: 'res', id: 'r1', ok: true, value: 'v' });
        expect(sent.at(-1)).toMatchObject({ to: 'ingress-a', message: { id: 'r1', ok: true, value: 'v' } });
    });

    it('turns away work by priority as the gateway fills, and counts it', () => {
        const { gateway, ctx, sent, env } = make();
        for (let i = 0; i < GATEWAY.capacity * 0.6; i++) gateway.receive(ctx, 'ingress-a', req(`n${i}`));
        gateway.receive(ctx, 'ingress-a', req('b', 'bulk'));
        gateway.receive(ctx, 'ingress-a', req('c', 'critical'));

        expect(sent.find((s) => (s.message as { id: string }).id === 'b')?.message).toMatchObject({ ok: false, error: 'shed' });
        expect(platforms(sent).some((s) => (s.message as { id: string }).id === 'c')).toBe(true);
        expect(env.metrics.shed).toEqual({ critical: 0, normal: 0, bulk: 1 });
        expect(env.safety.broken.size).toBe(0);
    });

    it('tries another instance after a wait when one does not answer, and counts the retry', () => {
        const { gateway, ctx, sent, at, env } = make(() => 0.01);
        gateway.receive(ctx, 'ingress-a', req('r1'));
        at(GATEWAY.ask);
        gateway.tick(ctx);
        at(ctx.now + GATEWAY.backoffCap);
        gateway.tick(ctx);
        const tried = platforms(sent).map((s) => s.to);

        expect(tried).toHaveLength(2);
        expect(tried[1]).not.toBe(tried[0]);
        expect(env.metrics.retries).toBe(1);
    });

    it('stops sending to an instance after enough failures in a row', () => {
        const { gateway, ctx, sent, at, env } = make(() => 0);
        for (let i = 0; i < GATEWAY.breakAfter + 1; i++) {
            gateway.receive(ctx, 'ingress-a', req(`r${i}`));
            const to = platforms(sent).at(-1)!.to;
            gateway.receive(ctx, to, { type: 'res', id: `r${i}`, ok: false, error: 'unavailable' });
            at(ctx.now + 1);
            gateway.tick(ctx);
        }

        expect(env.metrics.breakerOpened).toBeGreaterThanOrEqual(1);
    });

    it('answers a timeout rather than wait past the deadline', () => {
        const { gateway, ctx, sent, at } = make(() => 1);
        gateway.receive(ctx, 'ingress-a', req('r1', 'normal', 900));
        at(GATEWAY.ask);
        gateway.tick(ctx);

        expect(sent.at(-1)).toMatchObject({ to: 'ingress-a', message: { id: 'r1', ok: false, error: 'timeout' } });
    });

    it('sends nothing for a request already past its deadline, and forgets its jobs on a restart', () => {
        const { gateway, ctx, sent } = make();
        ctx.now = 1000;
        gateway.receive(ctx, 'ingress-a', req('late', 'normal', 500));
        expect(sent).toHaveLength(0);
        gateway.receive(ctx, 'ingress-a', req('r1', 'normal', 99_999));
        gateway.restart();

        expect(gateway.inFlight).toBe(0);
    });
});
