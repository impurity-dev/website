import { defineWave } from './wave-spec';

/** 4. Poison: messages that cannot be processed. */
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

export const poison = defineWave<Poison>({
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
