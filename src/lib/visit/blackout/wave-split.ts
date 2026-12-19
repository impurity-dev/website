import { defineWave, type Tone } from './wave-spec';

/** 3. Split: the regions lose each other. */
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

export const split = defineWave<Split>({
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
