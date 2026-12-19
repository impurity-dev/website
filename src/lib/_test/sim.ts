/** A context for driving one actor of the city by hand: what it sends is recorded, time is set by the test. */
import { vi } from 'vitest';
import type { Context } from '#lib/sims/system/cluster';
import type { Message } from '#lib/sims/system/messages';
import type { StateMachineId } from '#lib/sims/topology';

type Sent = { to: string; message: Message };

export const stubContext = (self: string, now = 0, random: () => number = () => 0.5) => {
    const sent: Sent[] = [];
    const ctx = {
        now,
        random,
        self: self as StateMachineId,
        send: vi.fn((to: string, message: Message) => void sent.push({ to, message })),
        log: vi.fn()
    } as unknown as Context<Message> & { now: number };
    return { ctx, sent, at: (t: number) => void (ctx.now = t) };
};
