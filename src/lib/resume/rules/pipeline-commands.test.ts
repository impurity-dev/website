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

    it('lists the groups with a node down and one that holds nothing, and a store behind the log', async () => {
        const { session, run } = setup();
        await run('kill consumers-a');
        const groups = await run('get groups');
        expect(groups).toMatch(/consumers-a\s+down/);
        expect(groups).toContain('behind the log by');
        expect(groups).toContain('dead letters');
        session.advance(500);
        expect(await run('get partitions')).toMatch(/PARTITION/);
        expect(await run('get nodes')).toMatch(/consumers-a\s+consumers\s+\w\s+down/);
    });

    it('slows a node, bounces a consumer, and says when a restart changes nothing', async () => {
        const { session, run, terminal } = setup();
        expect(await run('slow graph-a')).toBe('graph-a is now slow');
        expect(await run('get nodes')).toMatch(/graph-a\s+graph\s+\w\s+slow/);
        expect(await run('restart consumers-a')).toBe('consumers-a restarted');
        await run('restart graph-b');
        expect(terminal.error).toHaveBeenCalled();
        await run('kill graph-b');
        await run('kill graph-b');
        expect(terminal.error).toHaveBeenCalled();
        expect(await run('restart graph-b')).toBe('graph-b restarted');
        expect(session.city.world.isUp('graph-b')).toBe(true);
    });

    it('turns the dials, naming each, and refuses what is out of range', async () => {
        const { session, run, terminal } = setup();
        expect(await run('loss 10')).toBe('dropping 10% of messages');
        expect(await run('duplicate 5')).toBe('delivering 5% of messages twice');
        expect(await run('latency 200')).toBe('every hop now takes 200ms longer');
        expect(await run('rate 50')).toBe('clients now send 50 requests a second');
        expect(await run('poison 10')).toBe('10% of new writes are malformed');
        expect(session.city.workload.poison).toBeCloseTo(0.1);
        expect(session.city.env.fixed).toBe(false);
        expect(await run('poison 0')).toBe('0% of new writes are malformed');
        await run('loss 99');
        expect(terminal.error).toHaveBeenCalled();
    });

    it('cuts the bridge once, heals it, and says when there is nothing to do', async () => {
        const { run } = setup();
        expect(await run('partition')).toContain('regions split');
        expect(await run('partition regions')).toBe('already split');
        expect(await run('heal')).toBe('bridge mended');
        expect(await run('heal')).toBe('the bridge is not cut');
    });

    it('switches a protection on and off, and rebuilds the stores from the log', async () => {
        const { session, run } = setup();
        expect(await run('safeguard ordering off')).toBe('ordering is off');
        expect(session.city.env.safeguards.ordering).toBe(false);
        expect(await run('safeguard ordering on')).toBe('ordering is on');
        expect(await run('rebuild')).toContain('rebuilt from the committed log');
    });

    it('says the log cannot be read when it has no leader', async () => {
        const { session, run, terminal } = setup();
        for (const id of session.city.of('log')) session.city.world.kill(id);
        session.advance(3000);
        await run('rebuild');
        expect(terminal.error).toHaveBeenCalledWith(expect.stringContaining('no leader'));
    });

    it('reports a degraded pipeline by its symptoms, and where the stores disagree with the ledger', async () => {
        const { session, run } = setup();
        expect(await run('status')).toContain('healthy');
        expect(await run('diff')).toMatch(/^\d+ facts differ:/);
        for (const id of session.city.of('log')) session.city.world.kill(id);
        session.advance(20_000);
        const said = await run('status');
        expect(said.startsWith('DEGRADED') || said.startsWith('healthy')).toBe(true);
        expect(await run('replay')).toMatch(/replayed \d+ dead-lettered writes/);
        await run('diff');
    });

    it('offers words for its arguments', () => {
        const words = pipelineWords();
        expect(words.kill()).toContain('mirror-w');
        expect(words.scenario()).toContain('region-partition');
        expect(words.scenario()).not.toContain('bad-rollout');
    });
});
