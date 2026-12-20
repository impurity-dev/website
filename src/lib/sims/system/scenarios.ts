/**
 * Faults worth watching, each a short script on the one city: what to do, when, and what to
 * look for. Two groups, for the two views of the lab: how the apps are run, and how data
 * moves from a write to everything built from it.
 */
import { MACHINES } from '#lib/sims/topology';
import { ScriptRun, type Scripted } from './script';
import type { City } from './city';
import { idsOf } from './directory';
import type { EventLog } from './services/data/log';
import { WORKERS } from './services/fleet/orchestrator';
import type { Pump } from './services/data/pump';

export type Scenario = Scripted<City> & { lab: 'platform' | 'pipeline' };
export class ScenarioRun extends ScriptRun<City> {}

const workers = () => MACHINES.filter((m) => WORKERS.includes(m.service)).map((m) => m.id);
const control = () => idsOf('control');

/** The worker running the most instances: losing it shows the most. */
export const busiest = (city: City) => [...workers()].sort((a, b) => (city.containersOn(b)?.running.size ?? 0) - (city.containersOn(a)?.running.size ?? 0))[0];

/** The member of a group that leads it now, or the first if none does. */
const leaderOf = (city: City, ids: string[]) => ids.find((id) => city.world.isUp(id) && city.groupOf(id)?.leading) ?? ids[0];

/** The consumers machine holding the most partitions: losing it shows the most. */
const busiestConsumer = (city: City) =>
    [...idsOf('consumers')].sort((a, b) => (city.world.actor<Pump>(b)?.holds(city.now).length ?? 0) - (city.world.actor<Pump>(a)?.holds(city.now).length ?? 0))[0];

const mend = (city: City) => city.world.repair();

export const SCENARIOS: readonly Scenario[] = [
    {
        lab: 'platform',
        id: 'node-failure',
        title: 'Machine dies',
        summary: 'Detection, eviction and rescheduling',
        steps: [
            {
                at: 0,
                note: 'The busiest worker loses power. Requests retry round its instances at once; the control plane is slower to be sure.',
                run: (c) => c.world.kill(busiest(c))
            },
            {
                at: 6500,
                note: 'Heartbeats missed: the machine is NotReady and its instances leave the endpoints.'
            },
            {
                at: 11_000,
                note: 'Still silent, so its instances are evicted, replaced and scheduled elsewhere.'
            },
            { at: 18_000, note: 'It comes back empty and can take work again.', run: mend }
        ]
    },
    {
        lab: 'platform',
        id: 'node-partition',
        title: 'Machine cut off',
        summary: 'The control plane cannot tell cut from dead',
        steps: [
            {
                at: 0,
                note: 'A healthy worker is cut off. Its agent keeps its instances running: it has no orders to stop.',
                run: (c) => c.world.network.island([busiest(c)])
            },
            {
                at: 11_000,
                note: 'The control plane cannot tell this from a dead machine, so it replaces them. For a while both copies exist.'
            },
            {
                at: 17_000,
                note: 'It rejoins, learns the newer desired state, and stops the instances that were replaced.',
                run: mend
            }
        ]
    },
    {
        lab: 'platform',
        id: 'store-failover',
        title: 'Control leader dies',
        summary: 'Raft elects another',
        steps: [
            {
                at: 0,
                note: 'The control plane’s leader loses power. No change can be committed until the others elect a new one.',
                run: (c) => c.world.kill(leaderOf(c, control()))
            },
            {
                at: 6000,
                note: 'A new leader commits. The loops just carry on: whatever did not land is still a difference to fix.'
            },
            {
                at: 11_000,
                note: 'The old leader returns and its log is brought up to date.',
                run: mend
            }
        ]
    },
    {
        lab: 'platform',
        id: 'quorum-loss',
        title: 'Control loses quorum',
        summary: 'The control plane freezes, the apps do not',
        steps: [
            {
                at: 0,
                note: 'Two of three control machines die. Nothing can change now. Watch traffic: what is running keeps serving.',
                run: (c) => control().slice(0, 2).forEach(c.world.kill)
            },
            {
                at: 5000,
                note: 'And a worker dies. With no quorum nothing can be rescheduled: capacity is simply down.',
                run: (c) => c.world.kill(busiest(c))
            },
            {
                at: 14_000,
                note: 'One control machine returns. With two of three, the backlog is reconciled.',
                run: (c) => c.world.restart(control()[0])
            },
            { at: 24_000, note: 'Everything returns.', run: mend }
        ]
    },
    {
        lab: 'platform',
        id: 'controller-partition',
        title: 'Stale leader',
        summary: 'A cut-off leader is replaced, and what it says is refused',
        steps: [
            {
                at: 0,
                note: 'The control leader is cut off. It can still think it is in charge for a moment.',
                run: (c) => c.world.network.island([leaderOf(c, control())])
            },
            {
                at: 6000,
                note: 'Its majority is gone, so it steps down and the others elect a new leader under a new term. Anything the old one sends is refused.'
            },
            { at: 12_000, note: 'It rejoins as a follower.', run: mend }
        ]
    },
    {
        lab: 'platform',
        id: 'bad-rollout',
        title: 'Bad release',
        summary: 'A rolling update that stalls, then rolls back',
        steps: [
            {
                at: 0,
                note: 'A release of web that crashes on start is rolled out, a step at a time.',
                run: (c) => {
                    c.env.broken.add('web/v2');
                    c.release('web', 'v2');
                }
            },
            {
                at: 9000,
                note: 'It stalls: the new instance backs off in a crash loop. One old instance was given up, as the budget allows, and the rest keep serving.'
            },
            {
                at: 16_000,
                note: 'Roll back to the version that works.',
                run: (c) => void c.release('web', 'v1')
            }
        ]
    },
    {
        lab: 'platform',
        id: 'drain',
        title: 'Drain a machine',
        summary: 'Planned maintenance within disruption budgets',
        steps: [
            {
                at: 0,
                note: 'A worker is drained for maintenance. Instances move one at a time, never taking an app below its minimum.',
                run: (c) => void c.drain(busiest(c))
            },
            {
                at: 18_000,
                note: 'Maintenance done: it is uncordoned and can be scheduled on again.',
                run: (c) => workers().forEach((id) => c.cordon(id, false))
            }
        ]
    },
    {
        lab: 'platform',
        id: 'traffic-spike',
        title: 'Traffic spike',
        summary: 'Autoscaling until the workers are full',
        steps: [
            {
                at: 0,
                note: 'Traffic to web triples. The instances turn requests away until the autoscaler adds more.',
                run: (c) => void c.env.load.set('web', 84)
            },
            {
                at: 12_000,
                note: 'A worker dies at the peak. If the rest are full, some instances stay Pending.',
                run: (c) => c.world.kill(busiest(c))
            },
            {
                at: 24_000,
                note: 'The rush ends. Scale-down waits a while, so a brief dip does not cause flapping.',
                run: (c) => {
                    c.env.load.set('web', 24);
                    mend(c);
                }
            }
        ]
    },
    {
        lab: 'platform',
        id: 'flaky-network',
        title: 'Flaky network',
        summary: '12% packet loss and slow links',
        steps: [
            {
                at: 0,
                note: 'One message in eight is lost and the rest are slower. Loops simply try again.',
                run: (c) => {
                    c.world.network.loss = 0.12;
                    c.world.network.stretch = 1.8;
                }
            },
            {
                at: 8000,
                note: 'Safety checks stay green: loss costs time and availability, never correctness.'
            },
            { at: 15_000, note: 'The network recovers.', run: mend }
        ]
    },
    {
        lab: 'pipeline',
        id: 'broker-failover',
        title: 'Log leader dies',
        summary: 'Leader election in the event log',
        steps: [
            {
                at: 0,
                note: 'The event log’s leader crashes. Ledgers keep their events in their outboxes and offer them again.',
                run: (c) => c.world.kill(idsOf('log').find((id) => c.world.actor<EventLog>(id)?.group.leading) ?? idsOf('log')[0])
            },
            {
                at: 3000,
                note: 'A new leader is elected from those that hold everything committed, so nothing acknowledged is lost. Events offered again are recognised by id.'
            },
            {
                at: 10_000,
                note: 'The machine returns, copies what it missed, and only then counts again.',
                run: mend
            }
        ]
    },
    {
        lab: 'pipeline',
        id: 'write-quorum',
        title: 'Two log machines die',
        summary: 'Consistency chosen over availability',
        steps: [
            {
                at: 0,
                note: 'Two of the three log machines crash. One copy is not a majority: nothing more can be appended, rather than risk it.',
                run: (c) => idsOf('log').slice(0, 2).forEach(c.world.kill)
            },
            {
                at: 5000,
                note: 'The ledgers keep taking writes and hold their events in outboxes. The graph stops moving: watch the lag grow.'
            },
            {
                at: 10_000,
                note: 'The machines return, a leader is elected, and the backlog drains in order, with nothing lost.',
                run: mend
            }
        ]
    },
    {
        lab: 'pipeline',
        id: 'consumer-crash',
        title: 'Consumer dies',
        summary: 'Leases move and delivery is at least once',
        steps: [
            {
                at: 0,
                note: 'The consumer holding the most partitions crashes mid-batch. Until its leases run out, those partitions wait and lag builds.',
                run: (c) => c.world.kill(busiestConsumer(c))
            },
            {
                at: 4000,
                note: 'Another takes the leases under a new epoch and resumes from where each store says it is, so some records arrive twice.'
            },
            {
                at: 10_000,
                note: 'It rejoins. Each repeat was refused: a store applies only the next offset.',
                run: mend
            }
        ]
    },
    {
        lab: 'pipeline',
        id: 'region-partition',
        title: 'Regions split',
        summary: 'Both stay writable, then converge',
        steps: [
            {
                at: 0,
                note: 'The bridge between regions is cut. The east keeps accepting writes: watch the west copy fall behind.',
                run: (c) => void c.splitRegions(true)
            },
            {
                at: 9000,
                note: 'Nothing is blocked, but the west copy is not the whole truth.'
            },
            {
                at: 14_000,
                note: 'The bridge is mended. The relay catches up from the log, and the merges settle every difference: all copies agree.',
                run: (c) => void c.splitRegions(false)
            }
        ]
    },
    {
        lab: 'pipeline',
        id: 'duplicate-storm',
        title: 'Duplicate storm',
        summary: 'Idempotency earning its keep',
        steps: [
            {
                at: 0,
                note: 'Messages arrive twice and some vanish, so everything is retried. Every layer must tolerate repeats.',
                run: (c) => {
                    c.world.network.duplication = 0.3;
                    c.world.network.loss = 0.08;
                }
            },
            {
                at: 7000,
                note: 'The log refuses ids it holds; the stores refuse offsets they have passed. Counts stay exact.'
            },
            { at: 13_000, note: 'The network settles.', run: mend }
        ]
    },
    {
        lab: 'pipeline',
        id: 'latency',
        title: 'Slow network',
        summary: 'Tail latency and the error budget',
        steps: [
            {
                at: 0,
                note: 'Every hop gains 250ms and the bridge 600ms. Nothing fails, but the p99 climbs.',
                run: (c) => {
                    c.world.network.delay = 250;
                    c.world.network.wideDelay = 600;
                }
            },
            {
                at: 7000,
                note: 'Writes now miss the 1.5s objective: the burn rate says how fast the error budget is going.'
            },
            { at: 13_000, note: 'The latency clears and the backlog works off.', run: mend }
        ]
    },
    {
        lab: 'pipeline',
        id: 'poison',
        title: 'Poison messages',
        summary: 'Retries, dead letters and replay',
        steps: [
            {
                at: 0,
                note: 'Clients send writes the consumers cannot parse. Each is retried with backoff.',
                run: (c) => {
                    c.env.fixed = false;
                    c.workload.poison = 0.08;
                }
            },
            {
                at: 7000,
                note: 'After three tries each goes to the dead-letter queue, so one bad record cannot stall its partition.',
                run: (c) => void (c.workload.poison = 0)
            },
            {
                at: 13_000,
                note: 'Fixed consumers are deployed and the stores are read again from the log, dead letters included.',
                run: (c) => void c.replay()
            }
        ]
    },
    {
        lab: 'pipeline',
        id: 'no-safeguards',
        title: 'Safeguards off',
        summary: 'What goes wrong without them',
        steps: [
            {
                at: 0,
                note: 'An experiment: the stores’ protections are switched off while the network repeats messages.',
                run: (c) => {
                    c.env.safeguards.idempotency = false;
                    c.env.safeguards.ordering = false;
                    c.world.network.duplication = 0.3;
                    c.world.network.loss = 0.05;
                }
            },
            {
                at: 8000,
                note: 'Records take effect twice and older readings overwrite newer ones. The safety panel shows which promises broke.'
            },
            {
                at: 12_000,
                note: 'Safeguards back on. That stops new damage but heals nothing: the stores are still wrong.',
                run: (c) => {
                    c.env.safeguards.idempotency = true;
                    c.env.safeguards.ordering = true;
                    mend(c);
                }
            },
            {
                at: 17_000,
                note: 'The log is the source of truth: every store is rebuilt by reading it again.',
                run: (c) => void c.rebuild()
            }
        ]
    }
];
