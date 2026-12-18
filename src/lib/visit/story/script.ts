/** The people who pull you out, and the voice of the system itself. */
import type { ChaseFightSpec } from './chase-fight';
import type { Sight } from '#lib/kit/stealth';
import { BUTLER } from '#lib/kit/butler';
import { FALL_SECONDS, LEGS, QUICK, RIDE_SECONDS, RIFT, type Quick, type Regard, type Stand } from '#lib/visit/street';

/** Something said over the train's speaker: when, in seconds into its beat. */
export type Announcement = { at: number; text: string };

/**
 * `butler`: WINSLOW, the recruiter's AI butler; `overrun`: WINSLOW once the eye has turned and has
 * hold of him; `conductor`: the train's, over its speaker, on the way in.
 */
export type Speaker = 'vesper' | 'orin' | 'watcher' | 'butler' | 'overrun' | 'attendant' | 'conductor';

export const SPEAKERS: Record<Speaker, { name: string; role: string }> = {
    vesper: { name: 'VESPER', role: 'runs the crew' },
    orin: { name: 'ORIN', role: 'watches the watcher' },
    // the sign that flickered over the street: 見, "to see". It is not named until the safehouse
    watcher: { name: '見', role: 'it sees you' },
    attendant: { name: 'ATTENDANT', role: 'over the speakers' },
    conductor: { name: 'CONDUCTOR', role: 'over the train’s speaker' },
    butler: { name: BUTLER.name, role: BUTLER.role },
    overrun: { name: BUTLER.name, role: BUTLER.overrun }
};

/** A second voice: its `way` is the one it points you down (the Watcher's is a lure that costs you). */
export type Counter = { who: Speaker; text: string; at: number; way?: string };

export type BeatId =
    | 'ride'
    | 'platform'
    | 'roam'
    | 'arcade'
    | 'leave'
    | 'stare'
    | 'stir'
    | 'notice'
    | 'seen'
    | 'turned'
    | 'chase1'
    | 'chase2'
    | 'chase3'
    | 'chase4'
    | 'chase5'
    | 'chase6'
    | 'chase7'
    | 'cliff'
    | 'fall'
    | 'through'
    | 'safe'
    | 'crew'
    | 'signal'
    | 'round'
    | 'drone'
    | 'phrase'
    | 'ghost'
    | 'rules'
    | 'valgrind'
    | 'flee1'
    | 'flee2'
    | 'flee3'
    | 'arrived';

export type Place = 'hub' | 'safehouse' | 'arcade';

export type Beat = {
    id: BeatId;
    /** What the conductor says while it plays. */
    announces?: readonly Announcement[];
    who: Speaker;
    text: string;
    place: Place;
    /** Where you stand: a stand of the street, or a station of the causeway (`STATIONS`); none = the hub's own view. */
    station?: number | Stand;
    /** What your head is turned to. */
    /** What your head is turned to: in the street, or (`jar`) in the safehouse. */
    look?: Regard | 'jar';
    /** What the eye is seen doing. */
    sight?: Sight;
    /** What to type to go on. */
    command?: string;
    /** Goes on by itself after this many seconds, so nobody is ever stuck. */
    after?: number;
    /**
     * Other voices cutting in `at` seconds after the beat begins: the crew's word against the
     * Watcher's, or the other way about (the push and pull of the run).
     */
    counter?: readonly Counter[];
    /** In the chase: the way its speaker tells you to run (it takes their colour). */
    way?: string;
    /** In the chase: said by the voice you did not follow, once you run the way given. */
    replies?: Readonly<Record<string, { who: Speaker; text: string }>>;
    /** What is noticed on arriving at it, in the log (no one says it). */
    aside?: readonly string[];
    /** Part of the turn: hurried through when the tutorial is skipped (`skip`). */
    turn?: boolean;
    /** What happens to you on arriving at it, seen by the head. */
    gesture?: 'jolt';
    /** A drill of the briefing: a second wrong try lets you on anyway. */
    drill?: boolean;
    /** Quick-time events played in it, at their moments: the fall's (`QUICK`), the run's. */
    quick?: readonly Quick[];
    /** Where a bare `skip` takes you from it, if somewhere of its own (the ride: to the street). */
    skips?: BeatId;
    /** A leg of the chase: the ways you may run, each typed as `cd <way>`. */
    ways?: readonly string[];
    /** In the chase, said once its ways are offered (when the leg waits for something first). */
    landed?: readonly string[];
    /** In the chase: those after you coming for you, at their moments (`fight.ts`). */
    fights?: readonly ChaseFightSpec[];
    /** In the chase: one stands in whichever way you run (`blockOf`), and this is what is seen. */
    block?: string;
};

/** The legs of the chase where one stands in your way (owner, 2026-12-10; lines are drafts). */
const BLOCKING: Partial<Record<(typeof LEGS)[number]['id'], string>> = {
    chase2: 'one steps out in front of you and opens its arms. it is not going to move.',
    chase4: 'one drops into the way ahead, lands wrong, and stands up anyway, facing you.',
    chase6: 'one is already ahead of you. it unfolds across the way until there is no way round.'
};

/**
 * The fights of the chase, by leg (drafts, owner to judge at checkpoint 3): seconds after the
 * leg begins (or the fight before it is over: they come one at a time, owner 2026-12-17), on the
 * wall's clock, and what is seen as one comes. Each is required: its ways are offered once it is
 * done with.
 */
const FIGHTS: Record<(typeof LEGS)[number]['id'], readonly ChaseFightSpec[]> = {
    chase1: [
        {
            kind: 'pounce',
            at: 1.6,
            coming: 'one of them drops low behind you, its tag flaring, and leaps.'
        }
    ],
    chase2: [
        {
            kind: 'strike',
            at: 1.8,
            coming: 'one is through the crowd at the stall, at your shoulder.'
        }
    ],
    // an ambush: out of the dark of the alley, more than one at once, the world slowed
    chase3: [
        {
            kind: 'pounce',
            at: 1.2,
            slow: 0.4,
            coming: 'they come out of the dark between the bins.'
        },
        { kind: 'strike', at: 0.6, slow: 0.4, coming: 'and another, already at your back.' }
    ],
    chase4: [
        {
            kind: 'strike',
            at: 1.6,
            coming: 'one comes up the wall after you, hand over hand, reaching.'
        }
    ],
    chase5: [{ kind: 'swarm', at: 1.8, coming: 'they pour over the edge of the roof, all of them.' }],
    // the car's own fight begins once its roof gives way (`story.ts` `slide`)
    chase6: [],
    // the last: waiting at the gates, then the platform floods
    chase7: [
        { kind: 'pounce', at: 1.2, slow: 0.4, coming: 'they are waiting for you at the gates.' },
        { kind: 'strike', at: 0.8, slow: 0.4, coming: 'one is over the gate beside you.' },
        { kind: 'swarm', at: 2, coming: 'the platform floods with them.' }
    ]
};

/**
 * What is said at each leg of the chase: the crew, not yet met, tell you the way, and the Watcher
 * (which has taken WINSLOW) tells you not to.
 */
const LEG_LINES: Record<(typeof LEGS)[number]['id'], Pick<Beat, 'who' | 'text' | 'look' | 'aside' | 'landed' | 'counter' | 'way' | 'replies'>> = {
    chase1: {
        who: 'vesper',
        text: "Don't stop! The street is coming apart behind you. Straight across: cd crossing!",
        way: 'crossing',
        counter: [
            {
                who: 'watcher',
                at: 2.4,
                way: 'wires',
                text: 'Stand still. Or up the wires, where I can look at you.'
            }
        ]
    },
    chase2: {
        who: 'orin',
        text: "Keep going. Through the stall, and don't answer it, whatever it says.",
        way: 'stall',
        counter: [
            {
                who: 'watcher',
                at: 2.4,
                way: 'club',
                text: 'Answer me. Why run? The club is warm. Come in.'
            }
        ]
    },
    // the crew split: each names a different way, and neither is wrong
    chase3: {
        who: 'vesper',
        text: 'The street goes nowhere but the shutter. Left, through the buildings: cd shotengai!',
        way: 'shotengai',
        counter: [
            {
                who: 'orin',
                at: 2,
                way: 'arches',
                text: "No, not the shops: they're thickest there. Under the arches!"
            },
            { who: 'watcher', at: 4, text: 'Left is where I am. Everywhere is where I am.' }
        ],
        replies: {
            shotengai: { who: 'orin', text: 'Fine. Through the shops, then. Keep your head down.' },
            arches: { who: 'vesper', text: 'The arches, then. Fast, before they close behind you!' }
        }
    },
    // up off the ground: they run faster than they climb (drafts, owner to judge)
    chase4: {
        who: 'vesper',
        text: 'They run faster than they climb. Up! The fire escape: cd escape!',
        way: 'escape',
        counter: [
            {
                who: 'watcher',
                at: 2.4,
                way: 'pipe',
                text: 'Take the pipe. Climb to me. I am at the top of everything.'
            }
        ]
    },
    // across the roofs, the quarter coming apart below (drafts, owner to judge)
    chase5: {
        who: 'orin',
        text: "Across the roofs. Look down if you must, but don't stop. Over the gap: cd gap.",
        way: 'gap',
        look: 'pit',
        aside: ["below you the quarter's floor gives way. the shotengai, its glass roof, the yard: all of it is torn down into the dark."],
        counter: [
            {
                who: 'watcher',
                at: 2.4,
                way: 'ledge',
                text: 'Step down onto the ledge. Lower is closer to me.'
            }
        ]
    },
    // the train comes out of the tunnel over the arches, under your roof, and the arches give way
    chase6: {
        who: 'orin',
        text: "A train, out of the wall over the arches, right under you. They won't hold. Onto it and up it, before it comes down: cd train.",
        way: 'train',
        look: 'wreck',
        landed: [
            'the arches go out from under the train. its front car comes off its rail and tips, nose first, down past the edge of your roof.',
            'it hangs from the car behind, still in the tunnel, and it is still coming down.'
        ],
        counter: [{ who: 'watcher', at: 3, way: 'gantry', text: 'Under it. Under it. Under it.' }]
    },
    chase7: {
        who: 'vesper',
        text: 'The station. Over the gates and down the stairs, the shutter at the end of it. Almost there!',
        way: 'stairs',
        counter: [
            {
                who: 'watcher',
                at: 2.4,
                way: 'jump',
                text: 'The shutter is an eyelid. I am about to blink. Jump.'
            }
        ]
    }
};

/** The beats of the tutorial itself (a bare `skip` in one of them plays the turn quickly). */
export const TUTORIAL: readonly BeatId[] = ['ride', 'platform', 'roam', 'arcade', 'leave', 'stare'];

/** How much quicker the turn plays when the tutorial is skipped: about 3 s in all. */
export const HURRIED = 0.24;

/** How long each leg of the run takes: its word comes, then you are on to the next stretch. */
export const FLEE_SECONDS = 7;

/** The run along the causeway, leg by leg: who speaks, and what comes at you on it. */
const FLEE: readonly {
    id: 'flee1' | 'flee2' | 'flee3';
    /** How long the leg takes, if not `FLEE_SECONDS` (the first has the warp out to sit through). */
    seconds?: number;
    who: Speaker;
    text: string;
    quick: Quick;
}[] = [
    {
        id: 'flee1',
        // the warp out of the safehouse takes the first few seconds of it
        seconds: FLEE_SECONDS + 3.5,
        who: 'orin',
        text: "The causeway. Don't stop for anything. The whole world is its eye now.",
        quick: {
            word: 'jump',
            attack: 'wave',
            at: 5,
            seconds: 4,
            coming: 'the sea stands up beside the causeway, a wall of red cubes, and comes over.'
        }
    },
    {
        id: 'flee2',
        who: 'vesper',
        text: 'Drones, out of the rain. Keep low. Keep going.',
        quick: {
            word: 'hide',
            attack: 'drones',
            at: 1.5,
            seconds: 4,
            coming: 'three drones drop out of the rain, lights on you, diving.'
        }
    },
    {
        id: 'flee3',
        who: 'orin',
        text: "The harbour gates. It's looking right down the causeway at us. Go!",
        quick: {
            word: 'duck',
            attack: 'beam',
            at: 1.5,
            seconds: 4,
            coming: 'the eye in the tower opens all the way, and its light comes down the causeway.'
        }
    }
];

/** The opening, in order. */
export const BEATS: readonly Beat[] = [
    // in on the last train: past the calm city, into the tunnel, braking into the station
    {
        id: 'ride',
        who: 'butler',
        text: "Uplink holding. We are inside the candidate's system, on the last train in, the city going by the windows. The next stop is ours.",
        place: 'hub',
        station: 'carriage',
        announces: [
            {
                at: 5,
                text: 'Good evening. This is the last service tonight, calling at ON-CALL only. You have been paged.'
            },
            {
                at: 25,
                text: 'Next stop, ON-CALL. ON-CALL. For FOUR NINES, please alight here. The doors will open on your side.'
            }
        ],
        after: RIDE_SECONDS + 0.6,
        skips: 'roam'
    },
    // the doors open onto the platform: down the stairs and through the gates to the street
    {
        id: 'platform',
        who: 'butler',
        text: 'ON-CALL. The doors are open, and the street is down the stairs. Do mind the gap: cd street.',
        place: 'hub',
        station: 'doorway',
        announces: [
            {
                at: 0.5,
                text: 'ON-CALL. This is ON-CALL. FOUR NINES is down the stairs and along the street. These platforms are monitored. Downtime is not permitted.'
            }
        ],
        command: 'cd street',
        after: 45,
        skips: 'roam'
    },
    // free to wander the street outside, until something notices (or long enough has passed)
    {
        id: 'roam',
        who: 'butler',
        text: 'A street at the edge of his system, and an arcade at the end of it, open. Nothing has noticed us. ls, to look about.',
        place: 'hub',
        station: 'mouth',
        after: 150
    },
    // inside FOUR NINES: the room to walk about in (its lessons come later); going back out is what wakes it
    {
        id: 'arcade',
        // the attendant: VESPER over the speakers, though nobody says so (the first lesson's line)
        who: 'attendant',
        text: 'Welcome to FOUR NINES. Free play tonight. Every cabinet hums on the one wire, and it hears you: ls shows what is here.',
        place: 'arcade',
        station: 'door',
        // time enough for the lessons; nobody is kept in here for good
        after: 600
    },
    // back out on the street: the doors shut behind you, and the street's tell (TUTORIAL 5.1)
    {
        id: 'leave',
        who: 'butler',
        text: 'Back out in the rain. The doors have shut behind you.',
        place: 'hub',
        // a few paces back from the doors, looking up at FOUR NINES' front
        station: 'out',
        look: 'arcade',
        aside: [
            'over the doors, a dome camera. it was looking across the street when you went in. it is looking at you.',
            'high on the wall, 見 has stopped flickering. it is lit steady now, and not quite the colour it was.'
        ],
        after: 5
    },
    // you turn round: everyone on the street has stopped, and is looking at you
    {
        id: 'stare',
        who: 'butler',
        text: 'Everyone has stopped walking. None of them has blinked since. Do not meet their eyes.',
        place: 'hub',
        station: 'out',
        look: 'folk',
        aside: ['down the whole street, nobody moves. every face is turned to you, and the rain runs into their open eyes.'],
        after: 5
    },
    // a few paces down the street: the music skips, the sign nearest the tower dims toward red
    {
        id: 'stir',
        who: 'butler',
        text: 'The beacon on the tower has just come on. A fault in the lamp, I expect.',
        place: 'hub',
        station: 'out',
        look: 'eye',
        counter: [{ who: 'vesper', at: 2, text: "That isn't a lamp. Get out of the street." }],
        after: 4,
        turn: true
    },
    {
        id: 'notice',
        who: 'overrun',
        text: 'How odd. My session list says there are two of us. There are two of. There is one of us. There has only ever been one.',
        place: 'hub',
        station: 'out',
        look: 'eye',
        sight: 'turning',
        after: 3.5,
        turn: true
    },
    // the city wakes under the eye, from FOUR NINES outward: the ground heaves, the buildings turn
    {
        id: 'seen',
        who: 'watcher',
        text: 'I SEE YOU.',
        place: 'hub',
        station: 'out',
        look: 'arcade',
        sight: 'sweeping',
        aside: [
            "over the doors, FOUR NINES' front splits open. it has teeth, and things reaching out of it.",
            'under it the street has started to move, like water. it is coming this way.'
        ],
        after: 3.5,
        turn: true
    },
    // and the people on it go with it
    {
        id: 'turned',
        who: 'watcher',
        text: 'Look at them. They were like you once. I hollowed them out and kept the shapes. You are next.',
        place: 'hub',
        station: 'out',
        look: 'folk',
        sight: 'sweeping',
        aside: ['their faces stutter, and split. arms go long and keep going.', 'every one of them takes a step toward you.'],
        after: 4.5,
        turn: true
    },
    // the chase: a leg at a time, a way of your choosing each, to the shutter at the shut end
    ...LEGS.map((leg, i): Beat => ({
        id: leg.id,
        ...LEG_LINES[leg.id],
        place: 'hub',
        // the first leg starts where you stand; after that, where the last way came out
        station: i === 0 ? 'out' : undefined,
        sight: 'sweeping',
        ways: Object.keys(leg.ways),
        fights: FIGHTS[leg.id],
        block: BLOCKING[leg.id],
        turn: true
    })),
    // the shutter gives way: the street was a ledge all along. The reveal is the attendant's own
    // words, in VESPER's name (docs/TUTORIAL.md 3.3); her line is a draft of Claude's, to be
    // rewritten for the fall (T7e)
    {
        id: 'cliff',
        who: 'vesper',
        text: "Can I help? Free play's over, and there's nothing past that shutter but its mouth. Jump anyway. Trust me. cd shutter.",
        counter: [{ who: 'watcher', at: 5, text: "Don't. There is nothing past that shutter but me." }],
        place: 'hub',
        look: 'shutter',
        sight: 'sweeping',
        command: 'cd shutter',
        aside: [
            'something comes in low out of the red and goes through the shutter. it tears away strip by strip, and behind it there is a long dark alley.',
            'the alley goes on past where you can see. at the end of it, somewhere, the street stops.'
        ],
        after: 14,
        turn: true
    },
    // off the edge, and down: three times the city comes at you, and a word must be typed
    {
        id: 'fall',
        who: 'vesper',
        text: "Don't look down. Things are going to come at you. When I say a word, type it. Don't think.",
        place: 'hub',
        station: 'falling',
        sight: 'sweeping',
        gesture: 'jolt',
        aside: [
            'you run. the alley closes round you, and ahead of you the floor lets go a slab at a time.',
            'you stop at the edge. it rocks under you, and then it is gone. below, as wide as the sky was, a mouth: ring inside ring of teeth, chewing.'
        ],
        quick: QUICK,
        counter: [
            {
                who: 'watcher',
                at: 5,
                text: 'Come down. I have kept a place for you between my teeth.'
            }
        ],
        after: FALL_SECONDS,
        turn: true
    },
    // a green portal opens under you: a ring of voxels round a light, and you fall through it
    {
        id: 'through',
        who: 'vesper',
        text: 'Green is ours. Through!',
        place: 'hub',
        station: 'falling',
        sight: 'sweeping',
        aside: ['under you, green cubes come out of nowhere and lock into a ring round a light, and you fall into it.'],
        after: RIFT.reached + 0.3
    },
    // the safehouse, in leaked memory (TUTORIAL 3.6 and 16.1): the briefing, how to evade it,
    // told as a little of the crew's story; every drill forgiven after a second try
    {
        id: 'safe',
        who: 'vesper',
        text: "You're in leaked memory: something it allocated once and lost the pointer to. It can't see what it can't point at. Yes, that was me over the speakers. I'm VESPER. That eye is the Watcher in the Rain, and it keeps a copy of everyone it sees.",
        place: 'safehouse',
        command: 'next'
    },
    {
        id: 'crew',
        who: 'orin',
        text: "ORIN. There were four of us. One let it scan his face, for a door that wasn't there. Something walks around out there wearing it now, and it isn't him.",
        place: 'safehouse',
        command: 'next'
    },
    {
        id: 'signal',
        who: 'orin',
        text: "It touched you on the way down. Your signal is what's left of you; at zero, it has you. Look: type status.",
        place: 'safehouse',
        command: 'status',
        drill: true
    },
    {
        id: 'round',
        who: 'vesper',
        text: 'It hunts in sweeps. It never stares. When the meter says it is on you, keep still: type stop. When it has passed, go on.',
        place: 'safehouse',
        command: 'stop',
        drill: true
    },
    {
        id: 'drone',
        who: 'orin',
        text: "That's one of its drones, in the jar. It dived at me last week. Where there's cover, they lose you: type hide.",
        place: 'safehouse',
        look: 'jar',
        command: 'hide',
        drill: true
    },
    {
        id: 'phrase',
        who: 'vesper',
        text: 'Catch you moving, and it throws a phrase at you: type it back before it has read you. Try mine. Type: no pointer leads here',
        place: 'safehouse',
        command: 'no pointer leads here',
        drill: true
    },
    {
        id: 'ghost',
        who: 'orin',
        text: "And if you'd rather not play its game at all, ghost walks you through it unseen. You'd miss the fun. Read about it: man ghost.",
        place: 'safehouse',
        command: 'man ghost',
        drill: true
    },
    {
        id: 'rules',
        who: 'vesper',
        text: "Out there are five lights: Tyler's systems. Who he is, where he's run, what he's built. Each has a gate, and behind each, something we'll need. Ready? Type leave.",
        place: 'safehouse',
        command: 'leave'
    },
    // valgrind (TUTORIAL 16.1, step 9): it checks its own memory for leaks, finds us, and frees
    // the safehouse out from under us
    {
        id: 'valgrind',
        who: 'vesper',
        text: "It's running valgrind on itself: checking its own memory for leaks. We are the leak. It is freeing us, and everything in here with us. Out, now!",
        place: 'safehouse',
        sight: 'sweeping',
        gesture: 'jolt',
        aside: [
            '==11408== Memcheck, a memory error detector',
            '==11408== HEAP SUMMARY: in use at exit: 4,096 bytes in 1 block',
            '==11408== 4,096 bytes in 1 block are definitely lost in loss record 1 of 1',
            '==11408==    at 0x4C2FB0F: malloc (vg_replace_malloc.c:299)',
            '==11408==    by 0x1BADF00D: ??? (the leak, where you are standing)',
            '==11408== freeing.'
        ],
        after: 5
    },
    // out into the world it has become, and the run along the causeway to the harbour; three
    // times it comes for you, and a word must be typed in time (a miss costs signal, never all)
    ...FLEE.map((leg, i): Beat => ({
        id: leg.id,
        who: leg.who,
        text: leg.text,
        place: 'hub',
        station: i + 1,
        sight: 'sweeping',
        quick: [leg.quick],
        after: leg.seconds ?? FLEE_SECONDS
    })),
    {
        id: 'arrived',
        who: 'vesper',
        text: 'You made it: the harbour, on your own two feet. The way on is under the water. Type hint where you are stuck, or cd /home/tyler/about to walk straight in.',
        place: 'hub',
        command: 'next',
        after: 14
    }
];

export type TipId = 'realm' | 'home' | 'stirring' | 'intercept' | 'evaded' | 'seen' | 'traced' | 'rerouted';

/** Said once each, the first time it matters, after the opening is over. */
export const TIPS: Record<TipId, { who: Speaker; text: string }> = {
    realm: {
        who: 'orin',
        text: "You're inside. ls to look around, cd into what you find, cat to read it. Tab completes. cd .. gets you out."
    },
    home: {
        who: 'orin',
        text: "Back on the water. Try sudo ps aux. It's a live system: sudo kill a service and watch the traffic."
    },
    rerouted: {
        who: 'orin',
        text: "See that? It went round the hole. Its gate still opens, and it'll be back shortly."
    },
    stirring: {
        who: 'vesper',
        text: "It's waking. The rain is how it looks: every drop is an eye. Nothing to do yet. Only know it."
    },
    intercept: {
        who: 'vesper',
        text: 'There! Type the phrase exactly. You have more time than you think.'
    },
    evaded: { who: 'orin', text: 'Clean. Slipping it buys you signal back.' },
    seen: {
        who: 'orin',
        text: 'It touched you. Lie low and your signal will come back. Most of it.'
    },
    traced: {
        who: 'vesper',
        text: "It burned your name. It keeps them, you know: every one it takes. We'll make you another. Type ghost if you've had enough of the hunt."
    }
};
