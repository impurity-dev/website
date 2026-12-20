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
});
