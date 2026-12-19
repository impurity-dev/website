import { describe, expect, it, vi } from 'vitest';
import { stubContext } from '#lib/_test/sim';
import { Env } from '#lib/sims/system/env';
import type { Message, Op } from '#lib/sims/system/messages';
import { EDGE, Ingress, type Result } from './ingress';

const READ: Op = { kind: 'read', key: 'count:a' };
const PROFILE: Op = { kind: 'read', key: 'profile:u1' };
const WRITE: Op = { kind: 'write', key: 'count:a', write: { kind: 'increment', node: 'c', by: 1 } };
const make = () => {
    const env = new Env();
    return { env, edge: new Ingress({ self: 'ingress-a', env }), ...stubContext('ingress-a', 1000) };
};
const answer = (id: string, extra: Partial<Extract<Message, { type: 'res' }>> = {}): Message => ({ type: 'res', id, ok: true, ...extra });

describe('Ingress', () => {
    it('sends a request to a gateway in its zone, and a profile read to a registry', () => {
        const { edge, ctx, sent } = make();
        edge.accept(ctx, 'r1', 'c1', READ, 'normal', vi.fn());
        edge.accept(ctx, 'r2', 'c1', PROFILE, 'normal', vi.fn());

        expect(sent[0].to).toMatch(/^gateway-a/);
        expect(sent[1].to).toMatch(/^registry-a/);
    });

    it('answers the client when the answer comes, and records how long it took', () => {
        const { edge, ctx, sent, at, env } = make();
        const done = vi.fn<(r: Result) => void>();
        edge.accept(ctx, 'r1', 'c1', READ, 'normal', done);
        at(1050);
        edge.receive(ctx, sent[0].to, answer('r1', { value: '3' }));

        expect(done).toHaveBeenCalledWith(expect.objectContaining({ ok: true, value: '3' }));
        expect(env.metrics.recent[0]).toMatchObject({ id: 'r1', ok: true, ms: 50 });
        expect(env.metrics.served).toBe(1);
    });

    it('records an acknowledged write for the audit, and not a read or a failure', () => {
        const { edge, ctx, env } = make();
        edge.accept(ctx, 'w1', 'c', WRITE, 'normal', vi.fn());
        edge.accept(ctx, 'w2', 'c', WRITE, 'normal', vi.fn());
        edge.accept(ctx, 'r1', 'c', READ, 'normal', vi.fn());
        edge.receive(ctx, 'gateway-a', answer('w1'));
        edge.receive(ctx, 'gateway-a', answer('w2', { ok: false, error: 'unavailable' }));
        edge.receive(ctx, 'gateway-a', answer('r1'));

        expect(env.audit.acked.map((a) => a.id)).toEqual(['w1']);
    });

    it('sends again to another gateway under the same id when no answer comes, then times out', () => {
        const { edge, ctx, sent, at } = make();
        const done = vi.fn<(r: Result) => void>();
        edge.accept(ctx, 'r1', 'c1', READ, 'normal', done);
        at(1000 + EDGE.ask);
        edge.tick(ctx);

        expect(sent).toHaveLength(2);
        expect(sent[1].to).not.toBe(sent[0].to);
        expect((sent[1].message as { id: string }).id).toBe('r1');
        at(1000 + EDGE.deadline);
        edge.tick(ctx);
        expect(done).toHaveBeenCalledWith({ ok: false, error: 'timeout' });
    });

    it('limits what one priority may take, without crowding out another', () => {
        const { edge, ctx, env } = make();
        const results: Result[] = [];
        for (let i = 0; i < EDGE.burst + 3; i++) edge.accept(ctx, `b${i}`, 'c', READ, 'bulk', (r) => results.push(r));
        const critical = vi.fn();
        edge.accept(ctx, 'c1', 'c', READ, 'critical', critical);

        expect(results.filter((r) => r.error === 'limited')).toHaveLength(3);
        expect(env.metrics.limited).toBe(3);
        expect(critical).not.toHaveBeenCalled();
    });

    it('refills its tokens over time, up to the burst', () => {
        const { edge, ctx, at } = make();
        for (let i = 0; i < EDGE.burst; i++) edge.accept(ctx, `b${i}`, 'c', READ, 'bulk', vi.fn());
        at(ctx.now + 10_000);
        edge.tick(ctx);
        const results: Result[] = [];
        for (let i = 0; i < EDGE.burst + 2; i++) edge.accept(ctx, `n${i}`, 'c', READ, 'bulk', (r) => results.push(r));

        expect(results.filter((r) => r.error === 'limited')).toHaveLength(2);
    });

    it('shows the client a closed connection on a restart', () => {
        const { edge, ctx } = make();
        const done = vi.fn();
        edge.accept(ctx, 'r1', 'c', READ, 'normal', done);
        edge.restart();

        expect(done).toHaveBeenCalledWith({ ok: false, error: 'unavailable' });
    });

    it('ignores an answer to what it never took', () => {
        const { edge, ctx, env } = make();
        edge.receive(ctx, 'gateway-a', answer('nobody'));

        expect(env.metrics.served).toBe(0);
    });
});
