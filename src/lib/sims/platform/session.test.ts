import { describe, expect, it, vi } from 'vitest';
import { TerminalManager, type Terminal } from '$lib/kit/shell/terminal';
import { createSimCommands, simWords } from '$lib/resume/platform-commands';
import { SimSession } from './session';

const setup = () => {
	const session = new SimSession(7);
	const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
	const reveal = vi.fn();
	const commands = createSimCommands(terminal, session, reveal);
	const shell = new TerminalManager({ terminal, commands });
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

describe('SimSession', () => {
	it('is already serving everything when first seen', () => {
		const { cluster } = new SimSession(7);
		expect(cluster.converged).toBe(true);
		expect(cluster.metrics.success).toBeGreaterThan(0.5);
	});

	it('runs at the chosen speed, holds when paused, and tells followers', () => {
		const session = new SimSession(7);
		const seen = vi.fn();
		session.subscribe(seen);
		const start = session.cluster.now;
		session.speed = 2;
		for (let i = 0; i < 10; i++) session.frame(50);
		expect(session.cluster.now - start).toBe(1000);
		expect(seen.mock.calls.length).toBeGreaterThan(3);
		session.paused = true;
		session.frame(500);
		expect(session.cluster.now - start).toBe(1000);
	});

	it('only releases forward, and rolls back to what ran before', () => {
		const session = new SimSession(7);
		expect(session.release('web')).toBe('v2');
		session.advance(40_000);
		expect(session.rollback('web')).toBe('v1');
		session.advance(40_000);
		// forward again, never reusing a number that has been out
		expect(session.release('web')).toBe('v3');
	});

	it('repairs a bad release and a drained machine along with everything else', () => {
		const session = new SimSession(7);
		session.release('web', true);
		session.cordon('node-1', true, true);
		session.cluster.kill('store-1');
		session.advance(15_000);
		session.repair();
		session.advance(90_000);
		expect(session.cluster.converged).toBe(true);
		expect(session.cluster.truth.machines.get('node-1')!.unschedulable).toBe(false);
	});

	it('starts each scenario from a healthy system', () => {
		const session = new SimSession(7);
		session.cluster.kill('node-1');
		expect(session.play('flaky-network')).toBe(true);
		expect(session.cluster.isUp('node-1')).toBe(true);
		expect(session.play('nonsense')).toBe(false);
	});
});

describe('operating the cluster from the shell', () => {
	it('lists nodes, apps and instances', async () => {
		const { run } = setup();
		expect(await run('get nodes')).toContain('node-5');
		expect(await run('get apps')).toMatch(/web\s+4\/4\s+v1/);
		expect(await run('ps')).toMatch(/web-\w{4}\s+node-\d\s+Running\s+yes/);
	});

	it('kill leader takes the store leader, and another is elected', async () => {
		const { session, run, reveal } = setup();
		const old = session.cluster.leader!.id;
		expect(await run('kill leader')).toBe(`${old} lost power`);
		expect(reveal).toHaveBeenCalled();
		session.advance(10_000);
		expect(session.cluster.leader!.id).not.toBe(old);
		await run(`restart ${old}`);
		expect(session.cluster.isUp(old)).toBe(true);
	});

	it('kill of an instance hangs it, and the cluster restarts it', async () => {
		const { session, run } = setup();
		const name = [...session.cluster.truth.instances.keys()][0];
		expect(await run(`kill ${name}`)).toContain('hangs');
		session.advance(10_000);
		expect(session.cluster.counters.restarts).toBe(1);
		expect(await run(`describe ${name}`)).toContain('1 restarts');
	});

	it('scales, releases, drains and reports', async () => {
		const { session, run } = setup();
		await run('scale jobs 4');
		await run('deploy api');
		await run('drain node-2');
		session.advance(60_000);
		expect(session.cluster.truth.apps.get('jobs')!.replicas).toBe(4);
		expect(session.cluster.truth.apps.get('api')!.version).toBe('v2');
		expect(session.cluster.agents.get('node-2')!.containers.size).toBe(0);
		expect(await run('get nodes')).toContain('Draining');
		await run('uncordon node-2');
		expect(await run('status')).toContain('leads term');
		expect(await run('invariants')).toContain('holds   A lease has one holder per epoch');
		expect(await run('events')).toContain('rolling out api v2');
	});

	it('says so when nothing can be changed', async () => {
		const { session, run, terminal } = setup();
		session.cluster.kill('store-1');
		session.cluster.kill('store-2');
		session.advance(5000);
		await run('scale web 8');
		expect(terminal.error).toHaveBeenCalledWith(expect.stringContaining('cannot commit'));
		expect(await run('status')).toContain('NO LEADER');
	});

	it.each(['kill db-9', 'partition mars', 'loss 90', 'scale web 99', 'drain cp-1', 'deploy db'])(
		'refuses %s',
		async (line) => {
			const { run, terminal } = setup();
			await run(line);
			expect(terminal.error).toHaveBeenCalled();
		}
	);

	it('never names the product it is modelled on', async () => {
		const { run, commands, session } = setup();
		let said = Object.values(commands)
			.map((c) => c.desc)
			.join('\n');
		for (const line of ['get nodes', 'get apps', 'ps', 'status', 'scenario', 'invariants'])
			said += await run(line);
		session.play('node-failure');
		session.advance(30_000);
		said += session.cluster.events.map((e) => e.text).join('\n');
		expect(said).not.toMatch(/kubernetes|kubectl|kubelet|k8s|etcd/i);
		expect(Object.keys(simWords(session))).toContain('kill');
	});
});
