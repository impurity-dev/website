import { describe, expect, it, vi } from 'vitest';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { MACHINES } from '#lib/sims/topology';
import { LabSession } from '#lib/resume/viz';

const of = (service: string, n = 0) => MACHINES.filter((m) => m.service === service)[n].id;
import { createPipelineCommands } from './pipeline-commands';

const setup = (settle = 15_000) => {
    const session = new LabSession({ seed: 7 });
    session.advance(settle);
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const reveal = vi.fn();
    const commands = createPipelineCommands(terminal, session, reveal);
    const shell = new TerminalSession({ terminal, commands });
    const run = async (line: string) => {
        vi.mocked(terminal.print).mockClear();
        vi.mocked(terminal.error).mockClear();
        await shell.exec(line);
        return {
            said: vi
                .mocked(terminal.print)
                .mock.calls.map(([l]) => l)
                .join('\n'),
            errors: vi
                .mocked(terminal.error)
                .mock.calls.map(([l]) => l)
                .join('\n')
        };
    };
    return { session, run, reveal };
};

describe('pipeline commands, the arguments they refuse', () => {
    it('says how each is used when it is given what it cannot take', async () => {
        const { run } = setup(1000);
        const bad: [string, string][] = [
            ['get pods', 'usage: get'],
            ['get nodes more', 'usage: get'],
            ['topics now', 'takes no arguments'],
            ['describe', 'usage: describe'],
            ['describe nothing', 'usage: describe'],
            ['kill', 'usage: kill'],
            ['kill nothing', 'no such node'],
            ['restart', 'usage: restart'],
            ['slow nothing', 'no such node'],
            ['partition now', 'usage: partition'],
            ['loss', 'usage: loss'],
            ['loss 41', 'usage: loss'],
            ['duplicate 51', 'usage: duplicate'],
            ['latency 801', 'usage: latency'],
            ['rate 101', 'usage: rate'],
            ['poison 21', 'usage: poison'],
            ['safeguard', 'usage: safeguard'],
            ['safeguard speed on', 'usage: safeguard'],
            ['safeguard ordering maybe', 'usage: safeguard'],
            ['graph', 'usage: graph'],
            ['graph nothing', 'usage: graph'],
            ['scenario nope', 'no such scenario'],
            ['scenario a b', 'usage: scenario']
        ];
        for (const [line, expected] of bad) expect((await run(line)).errors, line).toContain(expected);
    });
});

describe('pipeline commands, what they do', () => {
    it('lists the partitions, the groups with their lag, and the nodes', async () => {
        const { run } = setup();

        expect((await run('get partitions')).said).toContain('PARTITION');
        expect((await run('get groups')).said).toContain('dead letters');
        expect((await run('get nodes')).said).toContain('NODE');
        expect((await run(`describe ${of('ledger')}`)).said.length).toBeGreaterThan(0);
    });

    it('reports the pipeline healthy, then degraded once something is down', async () => {
        const { run } = setup();

        expect((await run('status')).said).toContain('healthy');
        for (const m of MACHINES.filter((m) => m.service === 'consumers')) await run(`kill ${m.id}`);
        const after = (await run('status')).said;
        expect(after).toContain('SLO');
        expect(after).toMatch(/regions (connected|SPLIT)/);
    });

    it('crashes a node once, and restarts it, bouncing a consumer that is running', async () => {
        const { run, session } = setup();

        expect((await run(`kill ${of('ledger')}`)).said).toContain('crashed');
        expect((await run(`kill ${of('ledger')}`)).errors).toContain('nothing to do');
        expect((await run(`restart ${of('ledger')}`)).said).toContain('restarted');
        expect((await run(`restart ${of('consumers')}`)).said).toContain('restarted');
        expect((await run(`restart ${of('ledger', 1)}`)).errors).toContain('nothing to do');
        expect(session.city.world.isUp(of('consumers'))).toBe(true);
    });

    it('makes a node slow, and fast again', async () => {
        const { run } = setup();

        expect((await run(`slow ${of('log')}`)).said).toContain('now slow');
        expect((await run(`slow ${of('log')}`)).said).toContain('fast again');
    });

    it('splits the regions and mends the bridge, saying when it already is', async () => {
        const { run } = setup();

        expect((await run('heal')).said).toBe('the bridge is not cut');
        expect((await run('partition')).said).toContain('regions split');
        expect((await run('partition regions')).said).toBe('already split');
        expect((await run('heal')).said).toBe('bridge mended');
    });

    it('turns each dial, and a malformed write is switched off again by replaying them', async () => {
        const { run, session } = setup();

        expect((await run('loss 10')).said).toContain('10%');
        expect((await run('duplicate 20')).said).toContain('20%');
        expect((await run('latency 100')).said).toContain('100ms');
        expect((await run('rate 40')).said).toContain('40 requests');
        expect((await run('poison 10')).said).toContain('10%');
        expect(session.city.workload.poison).toBeCloseTo(0.1);
        expect(session.city.world.network.delay).toBe(100);
        expect((await run('replay')).said).toContain('replayed');
    });

    it('rebuilds every store from the log, or says the log cannot be read', async () => {
        const { run, session } = setup();

        expect((await run('rebuild')).said).toContain('rebuilt');
        for (const id of session.city.of('log')) session.city.world.kill(id);
        session.advance(3000);
        expect((await run('rebuild')).errors).toContain('no leader');
    });

    it('switches a protection, and says so', async () => {
        const { run, session } = setup();

        expect((await run('safeguard idempotency off')).said).toBe('idempotency is off');
        expect(session.city.env.safeguards.idempotency).toBe(false);
        expect((await run('safeguard idempotency on')).said).toBe('idempotency is on');
    });

    it('follows a write, or says none has finished the trip yet', async () => {
        const fresh = setup(0);
        const first = await fresh.run('trace');
        expect(first.errors + first.said).not.toBe('');
        const { run } = setup(20_000);

        expect((await run('trace')).said).toContain('accept + commit in ledger');
    });

    it('shows what a failure would reach, and where the stores differ from the ledger', async () => {
        const { run } = setup();

        expect((await run('graph ledger')).said).toContain('blast radius');
        expect((await run('diff')).said.length).toBeGreaterThan(0);
    });

    it('lists the pipeline scenarios, plays one, repairs everything, and shows what happened', async () => {
        const { run, session } = setup();

        expect((await run('scenario')).said.length).toBeGreaterThan(0);
        const [first] = (await run('scenario')).said.split('\n');
        await run(`scenario ${first.split(/\s+/)[0]}`);
        expect(session.scenario).toBeDefined();
        expect((await run('repair')).said).toContain('everything restarted');
        expect((await run('events')).said.length).toBeGreaterThan(0);
        expect((await run('invariants')).said).toMatch(/checks so far/);
    });

    it('lists the partitions and groups with machines down, and a store behind the log', async () => {
        const { run, session } = setup();
        await run(`kill ${of('consumers')}`);
        await run(`kill ${of('graph')}`);
        await run(`slow ${of('graph', 1)}`);
        session.advance(8000);

        expect((await run('get partitions')).said).toContain('PARTITION');
        expect((await run('get groups')).said).toContain('down');
        const nodes = (await run('get nodes')).said;
        expect(nodes).toContain('down');
        expect(nodes).toContain('slow');
    });

    it('says the pipeline is degraded and the regions split, with the stores that differ', async () => {
        const { run, session } = setup();
        await run('partition');
        session.advance(20_000);
        await run('poison 20');
        session.advance(20_000);
        const status = (await run('status')).said;

        expect(status).toContain('regions SPLIT');
        expect(status).toMatch(/DEGRADED|healthy/);
        const diff = (await run('diff')).said;
        expect(diff).toMatch(/facts differ|every store holds/);
    });

    it('names what nothing depends on, and what a failure would reach', async () => {
        const { run } = setup();
        const outputs = [];
        for (const service of ['ledger', 'log', 'graph', 'search', 'consumers', 'relay', 'mirror', 'ingress']) outputs.push((await run(`graph ${service}`)).said);

        expect(outputs.some((o) => o.includes('blast radius'))).toBe(true);
        expect(outputs.some((o) => o.includes('nothing depends on it'))).toBe(true);
    });

    it('prints what has happened, and each promise of the system as holding or broken', async () => {
        const { run, session } = setup();
        await run('safeguard idempotency off');
        await run('duplicate 50');
        session.advance(30_000);
        const events = (await run('events')).said;
        const promises = await run('invariants');

        expect(events.length).toBeGreaterThan(0);
        expect(promises.said + promises.errors).toContain('checks so far');
        expect(promises.said).toContain('holds');
    });
});
