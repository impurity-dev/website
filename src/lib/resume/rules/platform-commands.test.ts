import { describe, expect, it, vi } from 'vitest';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { createSimCommands, simWords } from './platform-commands';
import { LabSession } from '#lib/resume/viz';
import { integration } from '#lib/_test/integration';

const setup = () => {
    const session = new LabSession({ seed: 7 });
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const reveal = vi.fn();
    const commands = createSimCommands(terminal, session, reveal);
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

describe('operating the apps from the shell', () => {
    it('lists nodes, apps and instances', async () => {
        const { run } = setup();
        expect(await run('get nodes')).toContain('batch-c');
        expect(await run('get apps')).toMatch(/web\s+4\/4\s+v1/);
        expect(await run('ps')).toMatch(/web-\w{4}\s+\w+-\w\s+Running\s+yes/);
    });

    it('kill leader takes the control leader, and another is elected', async () => {
        const { session, run, reveal } = setup();
        const old = session.city.controlLeader()!.self;
        expect(await run('kill leader')).toBe(`${old} lost power`);
        expect(reveal).toHaveBeenCalled();
        session.advance(10_000);
        expect(session.city.controlLeader()!.self).not.toBe(old);
        await run(`restart ${old}`);
        expect(session.city.world.isUp(old)).toBe(true);
    });

    it('kill of an instance hangs it, and the city restarts it', async () => {
        const { session, run } = setup();
        const name = [...session.city.fleet!.instances.names()][0];
        expect(await run(`kill ${name}`)).toContain('hangs');
        session.advance(10_000);
        expect(session.city.env.metrics.restarts).toBe(1);
        expect(await run(`describe ${name}`)).toContain('1 restarts');
    });

    integration('scales, releases, drains and reports', async () => {
        const { session, run } = setup();
        await run('scale jobs 4');
        await run('deploy api');
        await run('drain batch-b');
        session.advance(60_000);
        const { city } = session;
        expect(city.fleet!.apps.find('jobs')!.replicas).toBe(4);
        expect(city.fleet!.apps.find('api')!.version).toBe('v2');
        expect(city.containersOn('batch-b')!.running.size).toBe(0);
        expect(await run('get nodes')).toContain('Draining');
        await run('uncordon batch-b');
        expect(await run('status')).toContain('leads term');
        expect(await run('invariants')).toContain('holds   A lease has one holder per epoch');
        expect(await run('events')).toContain('rolling out api v2');
    });

    it('says so when nothing can be changed', async () => {
        const { session, run, terminal } = setup();
        session.city.world.kill('control-a');
        session.city.world.kill('control-b');
        session.advance(5000);
        await run('scale web 8');
        expect(terminal.error).toHaveBeenCalledWith(expect.stringContaining('cannot commit'));
        expect(await run('status')).toContain('NO LEADER');
    });

    it.each(['kill db-9', 'partition mars', 'loss 90', 'scale web 99', 'drain control-a', 'deploy db'])('refuses %s', async (line) => {
        const { run, terminal } = setup();
        await run(line);
        expect(terminal.error).toHaveBeenCalled();
    });

    it('cuts a machine off and heals it', async () => {
        const { session, run } = setup();
        await run('partition batch-a');
        expect(session.city.world.network.cutOff).toEqual(['batch-a']);
        expect(await run('get nodes')).toContain('cut off');
        expect(await run('heal')).toContain('healed');
        expect(session.city.world.network.cutOff).toEqual([]);
    });

    it('never names the product it is modelled on', async () => {
        const { run, commands, session } = setup();
        let said = Object.values(commands)
            .map((c) => c.desc)
            .join('\n');
        for (const line of ['get nodes', 'get apps', 'ps', 'status', 'scenario', 'invariants']) said += await run(line);
        session.play('node-failure');
        session.advance(30_000);
        said += session.city.world.events.map((e) => e.text).join('\n');
        expect(said).not.toMatch(/kubernetes|kubectl|kubelet|k8s|etcd/i);
        expect(Object.keys(simWords(session))).toContain('kill');
    });

    it('describes a worker with what runs on it, an instance, and refuses what is not there', async () => {
        const { session, run } = setup();
        const worker = session.city.fleet!.instances.values().next().value!.node!;
        const onWorker = await run(`describe ${worker}`);
        expect(onWorker).toMatch(/cpu \d+\/\d+ {2}running \d+/);
        expect(onWorker).toMatch(/ {2}\w+-\w+ {2}Running, ready/);
        const name = [...session.city.fleet!.instances.names()][0];
        expect(await run(`describe ${name}`)).toMatch(/on [\w-]+\n.*ready, 0 restarts/);
        expect(await run('describe control-a')).toMatch(/term \d+/);
        expect(await run('describe ingress-a')).toMatch(/% of requests answered/);
        await run('describe nothing');
        await run('describe');
    });

    it('lists the nodes with the state each is in, and the apps and the instances', async () => {
        const { run } = setup();
        const nodes = await run('get nodes');
        expect(nodes).toMatch(/control-a\s+(leader|follower)/);
        expect(nodes).toMatch(/Ready/);
        expect(await run('get instances')).toContain('INSTANCE');
        expect(await run('get')).toContain('NODE');
        await run('get pods');
    });

    it('slows a node and then makes it fast again, and restarts one only if it is down', async () => {
        const { session, run, terminal } = setup();
        expect(await run('slow batch-a')).toBe('batch-a is now slow');
        expect(await run('slow batch-a')).toBe('batch-a is fast again');
        await run('restart batch-a');
        expect(terminal.error).toHaveBeenCalledWith('restart: batch-a is already up');
        await run('kill batch-a');
        await run('kill batch-a');
        expect(terminal.error).toHaveBeenCalledWith('kill: batch-a is already down');
        expect(await run('restart batch-a')).toBe('batch-a is starting');
        expect(session.city.world.isUp('batch-a')).toBe(true);
        await run('slow');
        await run('slow nowhere');
    });

    it('drops messages, sets the traffic, and says there is no partition to heal', async () => {
        const { session, run } = setup();
        expect(await run('loss 12')).toBe('dropping 12% of messages');
        expect(session.city.world.network.loss).toBeCloseTo(0.12);
        expect(await run('load 90')).toBe('web now receives 90 requests a second');
        expect(session.city.env.load.get('web')).toBe(90);
        expect(await run('heal')).toBe('there is no partition');
    });

    it('scales, deploys, deploys a bad one and rolls back, naming each', async () => {
        const { session, run, reveal, terminal } = setup();
        expect(await run('scale web 5')).toContain('asked for 5 of web');
        expect(reveal).toHaveBeenCalled();
        expect(await run('deploy web')).toContain('rolling out web v2');
        expect(await run('deploy web bad')).toContain('(it will crash on start)');
        session.advance(20_000);
        await run('status');
        expect(await run('rollback web')).toMatch(/rolling web back to v\d/);
        await run('rollback jobs');
        expect(terminal.error).toHaveBeenCalledWith('rollback: nothing to return jobs to');
        await run('deploy web later');
        await run('rollback');
    });

    it('cordons, uncordons and drains a worker, and says why when it cannot', async () => {
        const { session, run, terminal } = setup();
        expect(await run('cordon batch-a')).toBe('cordon: batch-a');
        expect(await run('uncordon batch-a')).toBe('uncordon: batch-a');
        expect(await run('drain batch-a')).toBe('drain: batch-a');
        session.city.world.kill('control-a');
        session.city.world.kill('control-b');
        session.advance(5000);
        await run('cordon batch-b');
        await run('deploy web');
        await run('kill leader');
        await run('partition leader');
        await run('restart leader');
        expect(terminal.error).toHaveBeenCalledWith(expect.stringContaining('no control leader'));
    });

    it('lists the scenarios, plays one, and repairs everything', async () => {
        const { session, run } = setup();
        const list = await run('scenario');
        expect(list).toContain('node-failure');
        expect(await run('scenario node-failure')).toBe(session.scenario!.note);
        expect(await run('repair')).toContain('everything powered on');
        await run('scenario nowhere');
        await run('scenario a b');
    });

    it('reports a safety property that is broken, and a crash loop', async () => {
        const { session, run, terminal } = setup();
        session.city.env.safety.broken.set('monotonic' as never, 'it went back');
        await run('invariants');
        expect(terminal.error).toHaveBeenCalledWith(expect.stringMatching(/^BROKEN {2}.*: it went back$/));
        session.city.env.broken.add('web/v2');
        await run('deploy web');
        session.advance(60_000);
        await run('status');
    });

    it('offers the names a command takes, including an instance for kill', () => {
        const { session } = setup();
        const words = simWords(session);
        const instance = [...session.city.fleet!.instances.names()][0];
        expect(words.kill()).toContain(instance);
        expect(words.kill()).toContain('leader');
        expect(words.restart()).not.toContain('leader');
        expect(words.cordon()).toContain('batch-a');
        expect(words.scale()).toContain('web');
        expect(words.scenario()).toContain('node-failure');
        expect(words.get()).toEqual(['nodes', 'apps', 'instances']);
    });
});
