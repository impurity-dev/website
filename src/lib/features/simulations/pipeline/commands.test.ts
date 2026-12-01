import { describe, expect, it, vi } from 'vitest';
import { TerminalManager, type Terminal } from '$lib/features/terminal/terminal';
import { createPipelineCommands, pipelineWords } from './commands';
import { PipelineSession } from './session';
import { latestTrace, slowestTrace, traceStages } from './view';

const setup = () => {
	const session = new PipelineSession(7);
	const terminal: Terminal = { print: vi.fn(), error: vi.fn(), input: vi.fn(), clear: vi.fn() };
	const reveal = vi.fn();
	const commands = createPipelineCommands(terminal, session, reveal);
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

describe('operating the pipeline from the shell', () => {
	it('lists nodes, partitions and consumer groups', async () => {
		const { run } = setup();
		expect(await run('get')).toContain('broker-w3');
		expect(await run('topics')).toMatch(/east\/local-0\s+broker-e1\s+1\s+3\/3/);
		expect(await run('get groups')).toContain('consumer-e1');
		expect(await run('describe broker-e1')).toContain('in sync for');
		for (const id of ['checkout', 'consumer-w1', 'mirror-e', 'graph-w'])
			expect(await run(`describe ${id}`)).toContain(id);
	});

	it('breaks things and reports what happened', async () => {
		const { session, run, reveal } = setup();
		await run('kill broker-e1');
		expect(reveal).toHaveBeenCalled();
		session.advance(5000);
		expect(await run('status')).toContain('DEGRADED: under-replicated');
		expect(await run('events')).toContain('leads, epoch 2');
		await run('restart broker-e1');
		await run('partition');
		session.advance(6000);
		expect(await run('diff')).toContain('facts differ');
		expect(await run('status')).toContain('SPLIT');
		await run('heal');
		session.advance(12_000);
		expect(await run('invariants')).not.toContain('BROKEN');
	});

	it('turns the dials, and recovers with replay, rebuild and repair', async () => {
		const { session, run } = setup();
		for (const line of ['loss 10', 'duplicate 20', 'latency 200', 'rate 8', 'poison 10'])
			await run(line);
		const { pipeline } = session;
		expect([pipeline.loss, pipeline.duplication, pipeline.delay, pipeline.rate]).toEqual([
			0.1, 0.2, 200, 8
		]);
		session.advance(8000);
		expect(await run('replay')).toMatch(/replayed [1-9]\d* dead-lettered/);
		expect(await run('rebuild')).toContain('rebuilt');
		await run('safeguard idempotency off');
		expect(pipeline.safeguards.idempotency).toBe(false);
		await run('repair');
		expect(pipeline.safeguards.idempotency).toBe(true);
		expect(pipeline.loss).toBe(0);
	});

	it('follows an event through every hop and shows a blast radius', async () => {
		const { session, run } = setup();
		expect(await run('trace')).toContain('apply to');
		expect(await run('graph payments-db west')).toContain('payments-api');
		const trace = latestTrace(session.pipeline)!;
		const stages = traceStages(trace);
		expect(stages).toHaveLength(5);
		for (const stage of stages) expect(stage.to).toBeGreaterThanOrEqual(stage.from);
		expect(slowestTrace(session.pipeline)).toBeDefined();
	});

	it.each(['kill mars', 'loss 90', 'safeguard luck off', 'graph nothing', 'partition node-1'])(
		'refuses %s',
		async (line) => {
			const { run, terminal } = setup();
			await run(line);
			expect(terminal.error).toHaveBeenCalled();
		}
	);

	it('offers words for its arguments', () => {
		const words = pipelineWords();
		expect(words.kill()).toContain('mirror-w');
		expect(words.scenario()).toContain('region-partition');
	});
});
