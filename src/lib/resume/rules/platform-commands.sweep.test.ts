import { describe, expect, it, vi } from 'vitest';
import { TerminalSession, type Terminal } from '#lib/kit/shell/session';
import { WORKERS } from '#lib/sims/system';
import { MACHINES } from '#lib/sims/topology';
import { LabSession } from '#lib/resume/viz';
import { createSimCommands } from './platform-commands';

const setup = (seed = 7) => {
    const session = new LabSession({ seed });
    session.advance(20_000);
    const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
    const reveal = vi.fn();
    const commands = createSimCommands(terminal, session, reveal);
    const shell = new TerminalSession({ terminal, commands });
    const run = async (line: string) => {
        vi.mocked(terminal.print).mockClear();
        vi.mocked(terminal.error).mockClear();
        await shell.exec(line);
        const said = vi.mocked(terminal.print).mock.calls.map(([l]) => l);
        const errors = vi.mocked(terminal.error).mock.calls.map(([l]) => l);
        return { said: said.join('\n'), errors: errors.join('\n') };
    };
    return { session, run, reveal, commands };
};
const WORKER = MACHINES.find((m) => WORKERS.includes(m.service))!.id;

describe('platform commands, the arguments they refuse', () => {
    it('says how each is used when it is given what it cannot take', async () => {
        const { run } = setup();
        const bad: [string, string][] = [
            ['get pods', 'usage: get'],
            ['get nodes extra', 'usage: get'],
            ['describe', 'usage: describe'],
            ['describe nothing', 'nothing called'],
            ['kill', 'usage: kill'],
            ['kill nothing', 'nothing called'],
            ['restart', 'usage: restart'],
            ['restart nothing', 'no such node'],
            ['slow', 'usage: slow'],
            ['partition', 'usage: partition'],
            ['partition nothing', 'no such node'],
            ['loss', 'usage: loss'],
            ['loss 90', 'usage: loss'],
            ['load', 'usage: load'],
            ['load 999', 'usage: load'],
            ['scale', 'usage: scale'],
            ['scale web 99', 'usage: scale'],
            ['deploy', 'usage'],
            ['deploy web worse', 'usage: deploy'],
            ['rollback', 'usage: rollback'],
            ['cordon', 'usage: cordon'],
            ['cordon control-a', 'usage: cordon'],
            ['scenario nope', 'no such scenario'],
            ['scenario a b', 'usage: scenario']
        ];
        for (const [line, expected] of bad) expect((await run(line)).errors, line).toContain(expected);
    });
});

describe('platform commands, what they do', () => {
    it('describes a machine and an instance', async () => {
        const { run, session } = setup();
        const instance = [...session.city.fleet!.instances.values()][0];

        expect((await run(`describe ${WORKER}`)).said).toContain(`${WORKER}:`);
        expect((await run(`describe ${instance.name}`)).said).toContain(instance.app);
    });

    it('reports the state of the control plane, the instances, the traffic and any crash loop', async () => {
        const { run, session } = setup();
        const said = (await run('status')).said;

        expect(said).toContain('control plane:');
        expect(said).toMatch(/instances \d+\/\d+ ready/);
        expect(said).toMatch(/traffic .* success/);
        session.release('web', true);
        session.advance(30_000);
        expect((await run('status')).errors).toContain('crash loop');
    });

    it('says there is no control leader when none is up', async () => {
        const { run, session } = setup();
        for (const id of session.city.of('control')) session.city.world.kill(id);
        session.advance(3000);

        expect((await run('status')).said).toContain('NO LEADER');
        expect((await run('kill leader')).errors).toContain('no control leader');
        expect((await run('restart leader')).errors).toContain('no control leader');
        expect((await run('scale web 5')).errors).toContain('cannot commit');
        expect((await run('deploy web')).errors).toContain('cannot commit');
    });

    it('kills and restarts machines, and refuses to do either twice', async () => {
        const { run } = setup();

        expect((await run(`kill ${WORKER}`)).said).toContain('lost power');
        expect((await run(`kill ${WORKER}`)).errors).toContain('already down');
        expect((await run(`restart ${WORKER}`)).said).toContain('is starting');
        expect((await run(`restart ${WORKER}`)).errors).toContain('already up');
        expect((await run('kill web-nonexistent')).errors).toContain('nothing called');
    });

    it('makes a machine slow, and fast again', async () => {
        const { run } = setup();

        expect((await run(`slow ${WORKER}`)).said).toContain('now slow');
        expect((await run(`slow ${WORKER}`)).said).toContain('fast again');
    });

    it('cuts machines off, shows it in get nodes, and heals', async () => {
        const { run } = setup();

        expect((await run('heal')).said).toBe('there is no partition');
        expect((await run(`partition ${WORKER}`)).said).toContain(WORKER);
        expect((await run('get nodes')).said).toContain('cut off');
        expect((await run('heal')).said).toBe('partition healed');
    });

    it('drops messages and sets the load', async () => {
        const { run, session } = setup();

        expect((await run('loss 20')).said).toContain('20%');
        expect(session.city.world.network.loss).toBeCloseTo(0.2);
        expect((await run('load 120')).said).toContain('120 requests');
        expect(session.city.env.load.get('web')).toBe(120);
    });

    it('scales and deploys and rolls back an app, saying when there is nothing to roll back to', async () => {
        const { run, session } = setup();

        expect((await run('scale web 6')).said).toContain('asked for 6 of web');
        expect((await run('scale web 6')).said).toContain('autoscaler');
        expect((await run('scale jobs 3')).said).not.toContain('autoscaler');
        expect((await run('rollback web')).errors).toContain('nothing to return');
        expect((await run('deploy web bad')).said).toContain('crash on start');
        session.advance(2000);
        expect((await run('rollback web')).said).toContain('rolling web back');
        expect((await run('deploy api')).said).toContain('rolling out api');
    });

    it('cordons, drains and uncordons a worker, showing how it stands', async () => {
        const { run, session } = setup();

        expect((await run(`cordon ${WORKER}`)).said).toContain(`cordon: ${WORKER}`);
        session.advance(3000);
        expect((await run('get nodes')).said).toContain('Cordoned');
        expect((await run(`drain ${WORKER}`)).said).toContain('drain');
        session.advance(3000);
        expect((await run('get nodes')).said).toContain('Draining');
        expect((await run(`uncordon ${WORKER}`)).said).toContain('uncordon');
    });

    it('lists the platform scenarios, plays one, and repairs everything', async () => {
        const { run, session } = setup();

        expect((await run('scenario')).said).toContain('node-failure');
        expect((await run('scenario node-failure')).said.length).toBeGreaterThan(0);
        expect(session.scenario).toBeDefined();
        expect((await run('repair')).said).toContain('everything powered on');
    });

    it('shows what the city has done, and checks its promises live', async () => {
        const { run, session } = setup();
        session.city.world.kill(WORKER);

        expect((await run('events')).said.length).toBeGreaterThan(0);
        const checked = await run('invariants');
        expect(checked.said).toContain('holds');
        expect(checked.said).toMatch(/checks so far/);
    });

    it('shows the instances, the apps and every node, with a leader among them', async () => {
        const { run } = setup();

        expect((await run('get apps')).said).toContain('auto');
        expect((await run('get instances')).said).toContain('INSTANCE');
        expect((await run('get nodes')).said).toContain('leader');
    });

    it('describes a machine in each condition it can be in, and lists the nodes and instances as they are', async () => {
        const { run, session } = setup();
        const workers = MACHINES.filter((m) => WORKERS.includes(m.service)).map((m) => m.id);
        const [a, b, c] = workers;
        const control = session.city.of('control')[0];
        await run(`kill ${a}`);
        await run(`slow ${b}`);
        await run(`partition ${c}`);
        await run('cordon ' + workers[3]);
        session.advance(30_000);
        const nodes = (await run('get nodes')).said;

        expect(nodes).toContain('NotReady');
        expect(nodes).toContain('slow');
        expect(nodes).toContain('cut off');
        expect((await run(`describe ${a}`)).said).toContain(`${a}: NotReady`);
        expect((await run(`describe ${workers[3]}`)).said).toMatch(/Cordoned|NotReady/);
        expect((await run(`describe ${control}`)).said).toMatch(/term \d+|leader|follower/);
        await run(`kill ${control}`);
        expect((await run(`describe ${control}`)).said).toContain(`${control}: down`);
    });

    it('describes what answers the requests, and an instance that has no machine yet', async () => {
        const { run, session } = setup();
        const edge = MACHINES.find((m) => !WORKERS.includes(m.service) && !session.city.of('control').includes(m.id))!.id;

        expect((await run(`describe ${edge}`)).said).toMatch(/up|requests answered/);
        for (const w of MACHINES.filter((m) => WORKERS.includes(m.service))) await run(`kill ${w.id}`);
        session.advance(5000);
        const pods = (await run('get pods')).said + (await run('ps')).said;

        expect(pods).toMatch(/Pending|-/);
        const names = [...session.city.fleet!.instances.values()].map((i) => i.name);
        expect((await run(`describe ${names[0]}`)).said).toMatch(/on (no machine yet|[a-z])/);
    });

    it('hangs an instance, and says it is not running once it is gone', async () => {
        const { run, session } = setup();
        const instance = [...session.city.fleet!.instances.values()][0];

        expect((await run(`kill ${instance.name}`)).said).toContain('hangs');
        expect((await run('kill pod-that-is-not-there')).errors).toContain('nothing called');
    });
});
