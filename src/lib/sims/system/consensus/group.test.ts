import { describe, expect, it, vi } from 'vitest';
import { Group } from './group';
import { Safety } from '#lib/sims/system/ops/safety';
import type { Context } from '#lib/sims/system/cluster';
import type { Message } from '#lib/sims/system/messages';

const context = (): Context<Message> => ({ now: 0, random: () => 0.5, send: vi.fn(), log: vi.fn() }) as unknown as Context<Message>;
const make = () => new Group({ name: 'g', self: 'a', members: ['a', 'b', 'c'], safety: new Safety(), hooks: { committed: vi.fn() } });

describe('Group', () => {
    it('starts as a follower with no leader', () => {
        const group = make();

        expect(group.leading).toBe(false);
        expect(group.leader).toBeUndefined();
        expect(group.has('x')).toBe(false);
    });

    it('takes only the messages of its own group', () => {
        const group = make();
        const ctx = context();

        expect(group.receive(ctx, 'b', { type: 'res', id: 'x', ok: true } as Message)).toBe(false);
        expect(group.receive(ctx, 'b', { type: 'raft', group: 'other', message: {} as never })).toBe(false);
    });

    it('wraps what its node sends in its own group’s name, to the peer', () => {
        const group = make();
        const ctx = context();
        group.start(ctx);
        for (let t = 0; t < 40; t++) group.tick({ ...ctx, now: t * 100 } as Context<Message>);

        const sent = vi.mocked(ctx.send).mock.calls;
        expect(sent.length).toBeGreaterThan(0);
        expect(sent.every(([, message]) => message.type === 'raft' && message.group === 'g')).toBe(true);
    });
});
