/**
 * The four waves, each a real failure of large distributed systems cut down to a few
 * choices: a cascading failure, an overload, a split between regions, and poison
 * messages. Every tempting mistake does what it does in real life, and every one can be
 * recovered from. The city's platform is fictional.
 */
import { defineWave, type AnyWave, type Tone } from './wave-spec';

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

// ── 3. Split: the regions lose each other ───────────────────────────────────

type Split = {
    link: boolean;
    /** Each region answers on its own instead of waiting for the other. */
    independent: boolean;
    westDown: boolean;
    /** Newest write wins by a logical clock, and repeats are ignored. */
    ordered: boolean;
    /** Records the two regions disagree about. */
    differ: number;
    /** Records an unordered merge has overwritten with older ones. */
    corrupt: number;
    verified: boolean;
};

const split = defineWave<Split>({
    id: 'split',
    title: 'SPLIT',
    alarm: 'The link between east and west is gone. Each region is waiting for the other to answer.',
    init: () => ({
        link: false,
        independent: false,
        westDown: false,
        ordered: false,
        differ: 0,
        corrupt: 0,
        verified: false
    }),
    tick: (s, dt) => {
        if (!s.link && s.independent && !s.westDown) s.differ = Math.min(900, s.differ + 12 * dt);
    },
    harm: (s) => (s.westDown ? 2.2 : 0) + (!s.link && !s.independent ? 1.6 : 0) + (s.corrupt ? 1.2 : 0) + (s.link && !s.verified ? 0.2 : 0),
    actions: [
        {
            id: 'kill-west',
            label: 'Shut down the west region',
            detail: 'One region cannot disagree with itself.',
            when: (s) => !s.westDown && !s.link,
            run: (s) => {
                s.westDown = true;
                return { say: 'Half the city just went dark on your order.', harm: 20 };
            }
        },
        {
            id: 'revive-west',
            label: 'Bring the west region back',
            detail: 'Give those people their city back.',
            when: (s) => s.westDown,
            run: (s) => {
                s.westDown = false;
                return { say: 'West is back.' };
            }
        },
        {
            id: 'independent',
            label: 'Let each region serve on its own',
            detail: 'Both keep accepting writes. They will disagree for a while.',
            when: (s) => !s.independent && !s.link,
            run: (s) => {
                s.independent = true;
                return {
                    say: 'Both regions are answering again. Their records are starting to drift apart. That is expected, if you can merge them safely.'
                };
            }
        },
        {
            id: 'order',
            label: 'Set a merge rule: newest wins',
            detail: 'By a logical clock, ignoring repeats. Where both sides changed a record, one change is dropped.',
            when: (s) => !s.ordered,
            run: (s) => {
                s.ordered = true;
                return {
                    say: 'Both sides will now reach the same answer, in any order. The price: where both changed one record, only the newest change survives and the other is silently dropped.'
                };
            }
        },
        {
            id: 'reconnect',
            label: 'Restore the link over the backup route',
            detail: 'Let the regions exchange everything they missed.',
            when: (s) => !s.link,
            run: (s) => {
                s.link = true;
                if (s.ordered) {
                    s.differ = 0;
                    return {
                        say: 'The regions are exchanging what they missed. Prove that they agree.'
                    };
                }
                s.corrupt = Math.max(40, Math.round(s.differ));
                s.differ = s.corrupt;
                return {
                    say: 'With no rule for conflicts, whatever arrived last won. Old records have overwritten new ones.',
                    harm: 16
                };
            }
        },
        {
            id: 'rebuild',
            label: 'Rebuild both regions from the event log',
            detail: 'Replay history in order to repair the records.',
            when: (s) => s.corrupt > 0 && s.ordered,
            run: (s) => {
                s.corrupt = 0;
                s.differ = 0;
                return {
                    say: 'The log still held every event. Replayed in order, both regions are repaired.'
                };
            }
        },
        {
            id: 'verify',
            label: 'Compare the two regions',
            detail: 'Check that they really do agree.',
            when: (s) => s.link,
            run: (s) => {
                if (s.differ || s.corrupt)
                    return {
                        say: `They do not agree: ${Math.round(s.differ)} records differ. ${s.ordered ? 'Repair them from the log.' : 'Set a merge rule, then repair them.'}`
                    };
                s.verified = true;
                return { say: 'Compared record by record: both regions match.' };
            }
        }
    ],
    solved: (s) => s.verified && !s.westDown,
    gauges: (s) => [
        { label: 'region link', value: s.link ? 'up' : 'CUT', tone: s.link ? 'good' : 'bad' },
        {
            label: 'records differing',
            value: `${Math.round(s.differ)}`,
            tone: s.corrupt ? 'bad' : s.differ ? 'warn' : 'good'
        },
        {
            label: 'merge rule',
            value: s.ordered ? 'newest wins' : 'none',
            tone: s.ordered ? 'good' : 'warn'
        },
        {
            label: 'proven equal',
            value: s.verified ? 'yes' : 'no',
            tone: s.verified ? 'good' : 'warn'
        }
    ],
    nodes: (s) => {
        const east: Tone = s.corrupt ? 'bad' : !s.link && !s.independent ? 'bad' : s.link ? 'good' : 'warn';
        return [
            {
                id: 'east',
                label: 'east region',
                tone: east,
                calls: s.link ? ['west'] : [],
                critical: true
            },
            { id: 'west', label: 'west region', tone: s.westDown ? 'bad' : east, critical: true },
            {
                id: 'link',
                label: 'inter-region link',
                tone: s.link ? 'good' : 'bad',
                culprit: !s.link
            }
        ];
    },
    hint: (s) => {
        if (s.westDown) return 'revive-west';
        if (!s.link && !s.independent) return 'independent';
        if (!s.ordered) return 'order';
        if (!s.link) return 'reconnect';
        return s.corrupt ? 'rebuild' : 'verify';
    },
    lesson: 'Stay available on both sides, settle how conflicts resolve before merging, then check the regions agree. Agreeing is not the same as keeping everything: newest-wins drops one of two simultaneous changes, so data that cannot lose one needs a merge that keeps both.',
    relates: 'kit'
});

// ── 4. Poison: messages that cannot be processed ────────────────────────────

type Poison = {
    aside: boolean;
    fixed: boolean;
    /** Bad messages set aside and waiting for a fix. */
    held: number;
    /** Messages queued behind the bad one. */
    stuck: number;
    /** Messages deleted and not yet recovered. */
    lost: number;
};

const HELD = 140;

const poison = defineWave<Poison>({
    id: 'poison',
    title: 'POISON',
    alarm: 'One kind of message crashes whatever reads it. Everything queued behind it has stopped.',
    init: () => ({ aside: false, fixed: false, held: 0, stuck: 800, lost: 0 }),
    tick: (s, dt) => {
        if (s.aside || s.fixed) {
            const before = s.stuck;
            s.stuck = Math.max(0, s.stuck - 160 * dt);
            if (before > 0 && !s.stuck) return 'The queue is flowing again.';
        } else {
            s.stuck += 60 * dt;
        }
    },
    harm: (s) => (s.stuck > 0 && !s.aside && !s.fixed ? 1.5 : 0) + (s.lost ? 1.5 : 0),
    actions: [
        {
            id: 'retry',
            label: 'Retry harder',
            detail: 'Try the failing message again, immediately, forever.',
            run: (s) => {
                s.stuck += 200;
                return {
                    say: 'It failed the same way a thousand more times. A bad message does not improve with repetition.',
                    harm: 10
                };
            }
        },
        {
            id: 'delete',
            label: 'Delete the queue',
            detail: 'No queue, no problem.',
            when: (s) => s.stuck > 0,
            run: (s) => {
                s.lost += Math.round(s.stuck);
                s.stuck = 0;
                return {
                    say: 'The jam is gone, and so is everything people sent. They noticed.',
                    harm: 22
                };
            }
        },
        {
            id: 'aside',
            label: 'Set failing messages aside',
            detail: 'A dead-letter queue: keep them safely and let the rest through.',
            when: (s) => !s.aside && !s.fixed,
            run: (s) => {
                s.aside = true;
                s.held = HELD;
                return { say: 'The bad messages are parked, not lost. Traffic flows around them.' };
            }
        },
        {
            id: 'fix',
            label: 'Deploy a fixed reader',
            detail: 'Teach the service to read the new message shape.',
            when: (s) => !s.fixed,
            run: (s) => {
                s.fixed = true;
                return { say: 'The new version can read what the old one choked on.' };
            }
        },
        {
            id: 'replay',
            label: 'Replay the parked messages',
            detail: 'Run them through again.',
            when: (s) => s.held > 0,
            run: (s) => {
                if (!s.fixed)
                    return {
                        say: 'They failed again and went straight back. The reader is not fixed yet.'
                    };
                s.held = 0;
                return { say: 'Every parked message went through. Nothing was lost.' };
            }
        },
        {
            id: 'recover',
            label: 'Recover deleted messages from the log',
            detail: 'The event log may still have them.',
            when: (s) => s.lost > 0,
            run: (s) => {
                s.stuck += s.lost;
                s.lost = 0;
                return {
                    say: 'Recovered from the log and queued again. You got lucky: someone kept a log.'
                };
            }
        }
    ],
    solved: (s) => s.fixed && !s.held && !s.stuck && !s.lost,
    gauges: (s) => [
        {
            label: 'stuck',
            value: `${Math.round(s.stuck)}`,
            tone: s.stuck > 400 ? 'bad' : s.stuck ? 'warn' : 'good'
        },
        { label: 'parked', value: `${s.held}`, tone: s.held ? 'warn' : 'good' },
        { label: 'lost', value: `${s.lost}`, tone: s.lost ? 'bad' : 'good' },
        { label: 'reader', value: s.fixed ? 'fixed' : 'crashing', tone: s.fixed ? 'good' : 'bad' }
    ],
    nodes: (s) => [
        {
            id: 'queue',
            label: 'queue',
            tone: s.stuck > 400 ? 'bad' : s.stuck ? 'warn' : 'good',
            calls: ['reader'],
            critical: true
        },
        {
            id: 'reader',
            label: 'reader service',
            tone: s.fixed ? 'good' : 'bad',
            culprit: !s.fixed
        },
        { id: 'parked', label: 'dead letters', tone: s.held ? 'warn' : 'good' }
    ],
    hint: (s) => {
        if (s.lost) return 'recover';
        if (!s.aside && !s.fixed) return 'aside';
        if (!s.fixed) return 'fix';
        return s.held ? 'replay' : 'wait';
    },
    lesson: 'Park what you cannot process, keep the rest moving, fix the reader, then replay. Lose nothing.',
    relates: 'lens'
});

export const WAVES: readonly AnyWave[] = [blind, flood, split, poison];
