/**
 * The four waves, each a real failure of large distributed systems cut down to a few
 * choices: a cascading failure, an overload, a split between regions, and poison
 * messages. Every tempting mistake does what it does in real life, and every one can be
 * recovered from. The city's platform is fictional.
 */
import { defineWave, type AnyWave, type Tone } from './wave-spec';
import { poison } from './wave-poison';
import { split } from './wave-split';

// ── 1. Blind: a cascading failure ───────────────────────────────────────────

type Blind = {
    traced: boolean;
    breaker: boolean;
    rolledBack: boolean;
    /** Extra load from everyone retrying at once, dying away over time. */
    storm: number;
    /** The ledger's health, 0..1. */
    ledger: number;
};

const blind = defineWave<Blind>({
    id: 'blind',
    title: 'BLIND',
    alarm: 'Every alarm in the city is ringing at once. Nothing says why.',
    init: () => ({ traced: false, breaker: false, rolledBack: false, storm: 0, ledger: 0.1 }),
    tick: (s, dt) => {
        s.storm = Math.max(0, s.storm - dt / 12);
        if (!s.rolledBack) return;
        // a fixed service still drowns while its callers keep hammering it with retries
        if (s.breaker && !s.storm) {
            const before = s.ledger;
            s.ledger = Math.min(1, s.ledger + dt / 6);
            if (before < 1 && s.ledger === 1) return 'The ledger is healthy. Its callers are let back in.';
        } else {
            s.ledger = Math.max(0.1, s.ledger - dt / 4);
        }
    },
    harm: (s) => (s.ledger >= 1 ? 0 : (s.breaker ? 0.5 : 1.5) + s.storm * 2),
    actions: [
        {
            id: 'restart-all',
            label: 'Restart everything',
            detail: 'Turn it all off and on again.',
            run: (s) => {
                s.storm = 1;
                s.ledger = 0.1;
                return {
                    say: 'Everything came back at once and retried at once. The flood of retries knocked it all over again.',
                    harm: 18
                };
            }
        },
        {
            id: 'restart-loudest',
            label: 'Restart the loudest service',
            detail: 'The front door has the most alarms. Bounce it.',
            run: () => ({
                say: 'The front door restarted, found the same thing behind it, and began failing again. The loudest service was only the last to find out.',
                harm: 6
            })
        },
        {
            id: 'trace',
            label: 'Trace the dependencies',
            detail: 'Follow the failing calls inward until they stop.',
            when: (s) => !s.traced,
            run: (s) => {
                s.traced = true;
                return {
                    say: 'The failures all lead to one place: the LEDGER, broken since its last release. Everything else is waiting on it.'
                };
            }
        },
        {
            id: 'breaker',
            label: 'Cut off the calls to the ledger',
            detail: 'A circuit breaker: callers fail fast and stop retrying.',
            when: (s) => s.traced && !s.breaker,
            run: (s) => {
                s.breaker = true;
                return {
                    say: 'Callers now fail fast and stop piling on. The spread slows. The ledger is still broken.'
                };
            }
        },
        {
            id: 'rollback',
            label: 'Roll back the ledger release',
            detail: 'Return it to the last version that worked.',
            when: (s) => s.traced && !s.rolledBack,
            run: (s) => {
                s.rolledBack = true;
                return {
                    say:
                        s.breaker && !s.storm
                            ? 'The old version is back, with room to breathe. Watch it recover.'
                            : 'The old version is back, but retries bury it as soon as it stands up. Something must hold them off.'
                };
            }
        }
    ],
    solved: (s) => s.ledger >= 1,
    gauges: (s) => [
        {
            label: 'requests failing',
            value: `${Math.round((1 - s.ledger) * (s.breaker ? 40 : 90))}%`,
            tone: s.ledger >= 1 ? 'good' : s.breaker ? 'warn' : 'bad'
        },
        {
            label: 'retry flood',
            value: s.storm ? 'SURGING' : !s.breaker && s.ledger < 1 ? 'building' : 'calm',
            tone: s.storm ? 'bad' : !s.breaker && s.ledger < 1 ? 'warn' : 'good'
        },
        {
            label: 'root cause',
            value: s.traced ? 'ledger' : 'unknown',
            tone: s.traced ? 'good' : 'bad'
        }
    ],
    nodes: (s) => {
        const ok = s.ledger >= 1;
        const upstream: Tone = ok ? 'good' : s.breaker && !s.storm ? 'warn' : 'bad';
        return [
            { id: 'door', label: 'front door', tone: upstream, calls: ['dispatch', 'transit'] },
            {
                id: 'dispatch',
                label: 'emergency dispatch',
                tone: upstream,
                calls: ['ledger'],
                critical: true
            },
            { id: 'transit', label: 'transit', tone: upstream, calls: ['ledger'] },
            { id: 'ledger', label: 'ledger', tone: ok ? 'good' : 'bad', culprit: s.traced }
        ];
    },
    hint: (s) => (!s.traced ? 'trace' : !s.breaker ? 'breaker' : !s.rolledBack ? 'rollback' : 'wait'),
    lesson: 'Find the source before touching anything, stop the retries, then fix it. The loudest alarm is usually a victim.',
    relates: 'map'
});

// ── 2. Flood: overload ──────────────────────────────────────────────────────

export const FLOOD = { partitions: 8, each: 100, emergency: 500, analytics: 400 } as const;

type Flood = {
    consumers: number;
    /** Analytics turned away. */
    shed: boolean;
    /** New requests of every kind turned away, emergencies among them. */
    refusing: boolean;
    /** Messages waiting. */
    backlog: number;
};

const arriving = (s: Flood) => (FLOOD.emergency + (s.shed ? 0 : FLOOD.analytics)) * (s.refusing ? 0.5 : 1);
export const capacity = (s: { consumers: number }) => Math.min(s.consumers, FLOOD.partitions) * FLOOD.each;

const flood = defineWave<Flood>({
    id: 'flood',
    title: 'FLOOD',
    alarm: 'The whole city is calling at once. The queue is growing faster than it can be read.',
    init: () => ({ consumers: 4, shed: false, refusing: false, backlog: 3000 }),
    tick: (s, dt) => {
        const before = s.backlog;
        s.backlog = Math.max(0, s.backlog + (arriving(s) - capacity(s)) * dt);
        if (before > 0 && s.backlog === 0) return 'The queue is empty.';
    },
    harm: (s) => {
        const waiting = s.backlog > 500 ? (capacity(s) >= arriving(s) ? 0.3 : 1.4) : 0;
        return waiting + (s.refusing ? 2.5 : 0);
    },
    actions: [
        {
            id: 'scale',
            label: 'Add 2 consumers',
            detail: 'More workers reading the queue in parallel.',
            when: (s) => s.consumers < 12,
            run: (s) => {
                s.consumers += 2;
                return s.consumers > FLOOD.partitions
                    ? {
                          say: `The queue has ${FLOOD.partitions} partitions and each is read by one consumer. The extra workers sit idle, and you are paying for them.`,
                          harm: 4
                      }
                    : { say: `${s.consumers} consumers reading. Throughput is up.` };
            }
        },
        {
            id: 'shed-analytics',
            label: 'Pause analytics traffic',
            detail: 'Turn away work that can wait until tomorrow.',
            when: (s) => !s.shed,
            run: (s) => {
                s.shed = true;
                return {
                    say: 'Analytics is paused. Every worker now serves traffic that matters.'
                };
            }
        },
        {
            id: 'refuse',
            label: 'Refuse half of all new requests',
            detail: 'Turn people away at the front door, whoever they are.',
            when: (s) => !s.refusing,
            run: (s) => {
                s.refusing = true;
                return {
                    say: 'The queue eases because you are hanging up on people, emergency calls included.',
                    harm: 12
                };
            }
        },
        {
            id: 'admit',
            label: 'Accept all requests again',
            detail: 'Stop turning people away.',
            when: (s) => s.refusing,
            run: (s) => {
                s.refusing = false;
                return { say: 'Everyone is being heard again.' };
            }
        },
        {
            id: 'purge',
            label: 'Empty the queue',
            detail: 'Delete everything waiting. Instant relief.',
            run: (s) => {
                s.backlog = 0;
                return {
                    say: 'The queue is empty because those calls are gone. Nobody is coming for them. It starts filling again.',
                    harm: 25
                };
            }
        }
    ],
    // an emptied queue counts for nothing unless it will stay empty
    solved: (s) => s.backlog === 0 && !s.refusing && capacity(s) > arriving(s),
    gauges: (s) => [
        {
            label: 'waiting',
            value: Math.round(s.backlog).toLocaleString('en-US'),
            tone: s.backlog > 2000 ? 'bad' : s.backlog > 500 ? 'warn' : 'good'
        },
        {
            label: 'arriving /s',
            value: `${arriving(s)}`,
            tone: arriving(s) > capacity(s) ? 'bad' : 'good'
        },
        {
            label: 'handled /s',
            value: `${capacity(s)}`,
            tone: capacity(s) > arriving(s) ? 'good' : 'warn'
        },
        {
            label: 'idle consumers',
            value: `${Math.max(0, s.consumers - FLOOD.partitions)}`,
            tone: s.consumers > FLOOD.partitions ? 'warn' : 'good'
        }
    ],
    nodes: (s) => {
        const pressure: Tone = s.backlog > 2000 ? 'bad' : s.backlog > 500 ? 'warn' : 'good';
        return [
            {
                id: 'emergency',
                label: 'emergency calls',
                tone: s.refusing ? 'bad' : pressure,
                calls: ['queue'],
                critical: true
            },
            {
                id: 'analytics',
                label: 'analytics',
                tone: s.shed ? 'warn' : pressure,
                calls: ['queue']
            },
            {
                id: 'queue',
                label: `queue · ${FLOOD.partitions} partitions`,
                tone: pressure,
                calls: ['workers'],
                culprit: s.backlog > 500
            },
            { id: 'workers', label: `consumers × ${s.consumers}`, tone: pressure }
        ];
    },
    hint: (s) => (s.refusing ? 'admit' : !s.shed ? 'shed-analytics' : s.consumers < FLOOD.partitions ? 'scale' : 'wait'),
    lesson: 'Scale up to the real limit, which here is the partition count, and shed what can wait. Never what cannot.',
    relates: 'objective'
});

export const WAVES: readonly AnyWave[] = [blind, flood, split, poison];
