import { ScriptRun, type Scripted } from '$lib/features/simulations/viz';
import { brokersOf, consumersOf, NODES, type Pipeline } from './system';

export type Scenario = Scripted<Pipeline>;
export class ScenarioRun extends ScriptRun<Pipeline> {}

/** The broker leading the most partitions in a region: losing it shows the most. */
export const busiestBroker = (pipeline: Pipeline) => {
	const led = (id: string) =>
		[...pipeline.partitions.east.values()].filter((p) => p.leader === id).length;
	return [...brokersOf('east')].sort((a, b) => led(b) - led(a))[0];
};

const restartAll = (pipeline: Pipeline) => NODES.forEach(({ id }) => pipeline.restart(id));

export const SCENARIOS: readonly Scenario[] = [
	{
		id: 'broker-failover',
		title: 'Broker dies',
		summary: 'Leader election among in-sync replicas',
		steps: [
			{
				at: 0,
				note: 'The east broker leading the most partitions crashes. Its producers keep their events and retry.',
				run: (p) => void p.kill(busiestBroker(p))
			},
			{
				at: 3000,
				note: 'Only an in-sync replica may lead, so nothing acknowledged is lost. Resent events are recognised by id.'
			},
			{
				at: 10_000,
				note: 'The broker returns, copies what it missed, and only then counts as in sync again.',
				run: restartAll
			}
		]
	},
	{
		id: 'write-quorum',
		title: 'Two brokers die',
		summary: 'Consistency chosen over availability',
		steps: [
			{
				at: 0,
				note: 'Two of the three east brokers crash. One copy is not enough: writes are refused rather than risked.',
				run: (p) =>
					brokersOf('east')
						.slice(0, 2)
						.forEach((b) => p.kill(b))
			},
			{
				at: 5000,
				note: 'Producers hold events in their outboxes. West is unaffected. Watch the outbox grow and the SLO burn.'
			},
			{
				at: 10_000,
				note: 'The brokers return, the in-sync set re-forms, and the backlog drains in order, with nothing lost.',
				run: restartAll
			}
		]
	},
	{
		id: 'consumer-crash',
		title: 'Consumer dies',
		summary: 'Rebalance and at-least-once redelivery',
		steps: [
			{
				at: 0,
				note: 'An east consumer crashes mid-batch. Until its session times out, its partitions wait and lag builds.',
				run: (p) => void p.kill(consumersOf('east')[0])
			},
			{
				at: 3500,
				note: 'The group rebalances. The survivor resumes from the last committed offset, so some events arrive twice.'
			},
			{
				at: 10_000,
				note: 'It rejoins and takes its share back. Each redelivery was ignored by event id.',
				run: restartAll
			}
		]
	},
	{
		id: 'region-partition',
		title: 'Regions split',
		summary: 'Both stay writable, then converge',
		steps: [
			{
				at: 0,
				note: 'The link between regions is cut. Both keep accepting writes: watch the two graphs drift apart.',
				run: (p) => void p.partition(true)
			},
			{
				at: 9000,
				note: 'The same entities have been written on both sides. Nothing is blocked, but neither side is the whole truth.'
			},
			{
				at: 14_000,
				note: 'The link returns. The mirrors catch up from their offsets, and last-writer-wins by hybrid clock settles every conflict: all copies agree, and for each pair of concurrent writes the older one is gone.',
				run: (p) => void p.partition(false)
			}
		]
	},
	{
		id: 'duplicate-storm',
		title: 'Duplicate storm',
		summary: 'Idempotency earning its keep',
		steps: [
			{
				at: 0,
				note: 'Messages arrive twice and some vanish, so everything is retried. Every layer must tolerate repeats.',
				run: (p) => {
					p.duplication = 0.3;
					p.loss = 0.08;
				}
			},
			{
				at: 7000,
				note: 'Brokers refuse ids already in the log; the graph ignores ids already applied. Alert counts stay exact.'
			},
			{
				at: 13_000,
				note: 'The network settles.',
				run: (p) => {
					p.duplication = 0;
					p.loss = 0;
				}
			}
		]
	},
	{
		id: 'latency',
		title: 'Slow network',
		summary: 'Tail latency and the error budget',
		steps: [
			{
				at: 0,
				note: 'Every hop gains 250ms and the wide-area link 600ms. Nothing fails, but the p99 climbs.',
				run: (p) => {
					p.delay = 250;
					p.wideDelay = 600;
				}
			},
			{
				at: 7000,
				note: 'Events now miss the 1.5s objective: the burn rate says how fast the error budget is going.'
			},
			{
				at: 13_000,
				note: 'The latency clears and the backlog works off.',
				run: (p) => {
					p.delay = 0;
					p.wideDelay = 0;
				}
			}
		]
	},
	{
		id: 'poison',
		title: 'Poison messages',
		summary: 'Retries, dead letters and replay',
		steps: [
			{
				at: 0,
				note: 'A producer ships events the consumers cannot parse. Each is retried with backoff.',
				run: (p) => {
					p.fixed = false;
					p.poisoning = 0.08;
				}
			},
			{
				at: 7000,
				note: 'After three tries each goes to the dead-letter queue, so one bad record cannot stall its partition.',
				run: (p) => void (p.poisoning = 0)
			},
			{
				at: 13_000,
				note: 'Fixed consumers are deployed and the dead letters replayed. Hybrid clocks stop late events overwriting newer facts.',
				run: (p) => void p.replay()
			}
		]
	},
	{
		id: 'no-safeguards',
		title: 'Safeguards off',
		summary: 'What goes wrong without them',
		steps: [
			{
				at: 0,
				note: 'An experiment: idempotency and ordering are switched off while the network duplicates messages.',
				run: (p) => {
					p.setSafeguard('idempotency', false);
					p.setSafeguard('ordering', false);
					p.duplication = 0.3;
					p.loss = 0.05;
				}
			},
			{
				at: 8000,
				note: 'Alerts are counted twice and older writes overwrite newer ones. The safety panel shows which promises broke.'
			},
			{
				at: 12_000,
				note: 'Safeguards back on. That stops new damage but heals nothing: the graphs are still wrong.',
				run: (p) => {
					p.setSafeguard('idempotency', true);
					p.setSafeguard('ordering', true);
					p.duplication = 0;
					p.loss = 0;
				}
			},
			{
				at: 17_000,
				note: 'The log is the source of truth: both graphs are rebuilt by replaying it, deduplicated by id.',
				run: (p) => void p.rebuild()
			}
		]
	}
];
