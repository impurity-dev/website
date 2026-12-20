import { describe, expect, it, vi } from 'vitest';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { createPipelineCommands, pipelineWords } from './pipeline-commands';
import { latestJourney, LabSession, slowestJourney, stagesOf } from '#lib/resume/viz';
import { integration } from '#lib/_test/integration';

const setup = () => {
    const session = new LabSession({ seed: 7 });
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const reveal = vi.fn();
    const commands = createPipelineCommands(terminal, session, reveal);
    const shell = new TerminalSession({ terminal, commands });
    const run = async (line: string) => {
        vi.mocked(terminal.print).mockClear();
        vi.mocked(terminal.error).mockClear();
        await shell.exec(line);
        return vi
            .mocked(terminal.print)
            .mock.calls.map(([l]) => l)
            .join('\n');
    };
    return { session, terminal, reveal, run, commands };
};

describe('operating the pipeline from the shell', () => {
    it('lists nodes, partitions and what reads them', async () => {
        const { run } = setup();
        expect(await run('get')).toContain('mirror-w');
        expect(await run('topics')).toMatch(/0\s+\d+\s+\d+\s+\d+\s+consumers-\w e\d/);
        expect(await run('get groups')).toContain('consumers-a');
        expect(await run('describe log-a')).toContain('log / committed');
        for (const id of ['ledger-0a', 'consumers-b', 'mirror-w', 'graph-c', 'relay-a']) expect(await run(`describe ${id}`)).toContain(id);
    });

    integration('breaks things and reports what happened', async () => {
        const { session, run, reveal } = setup();
        await run('kill log-a');
        expect(reveal).toHaveBeenCalled();
        session.advance(5000);
        expect(await run('events')).toContain('log-a died');
        await run('restart log-a');
        await run('partition');
        session.advance(20_000);
        expect(await run('status')).toContain('SPLIT');
        expect(await run('get groups')).toMatch(/mirror-w\s+behind the log by [1-9]/);
        await run('heal');
        await run('rate 0');
        session.advance(30_000);
        expect(await run('invariants')).not.toContain('BROKEN');
        expect(await run('diff')).toContain('hold');
    });

    integration('turns the dials, and recovers with replay, rebuild and repair', async () => {
        const { session, run } = setup();
        for (const line of ['loss 10', 'duplicate 20', 'latency 200', 'rate 40', 'poison 10']) await run(line);
        const { city } = session;
        const net = city.world.network;
        expect([net.loss, net.duplication, net.delay, city.workload.rate]).toEqual([0.1, 0.2, 200, 40]);
        session.advance(20_000);
        expect(await run('replay')).toMatch(/replayed [1-9]\d* dead-lettered/);
        expect(await run('rebuild')).toContain('rebuilt');
        await run('safeguard idempotency off');
        expect(city.env.safeguards.idempotency).toBe(false);
        await run('repair');
        expect(city.env.safeguards.idempotency).toBe(true);
        expect(net.loss).toBe(0);
        expect(city.workload.poison).toBe(0);
    });

    it('follows a write through every hop and shows a blast radius', async () => {
        const { session, run } = setup();
        expect(await run('trace')).toContain('apply to the graph');
        expect(await run('graph ledger')).toContain('platform');
        const journey = latestJourney(session.city)!;
        const stages = stagesOf(journey);
        expect(stages).toHaveLength(4);
        for (const stage of stages) expect(stage.to).toBeGreaterThanOrEqual(stage.from);
        expect(slowestJourney(session.city)).toBeDefined();
        expect(await run('status')).toContain('SLO');
    });

    it.each(['kill mars', 'loss 90', 'safeguard luck off', 'graph nothing', 'partition node-1'])('refuses %s', async (line) => {
        const { run, terminal } = setup();
        await run(line);
        expect(terminal.error).toHaveBeenCalled();
    });

    it('offers words for its arguments', () => {
        const words = pipelineWords();
        expect(words.kill()).toContain('mirror-w');
        expect(words.scenario()).toContain('region-partition');
        expect(words.scenario()).not.toContain('bad-rollout');
    });
});
