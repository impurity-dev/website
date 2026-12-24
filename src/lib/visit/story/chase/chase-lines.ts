import type { ChaseFightSpec } from './chase-fight';
import type { LEGS } from '#lib/visit/street';
import type { Beat } from '#lib/visit/story/script/story-script';

/** The legs of the chase where one stands in your way (owner, 2026-12-10; lines are drafts). */
export const BLOCKING: Partial<Record<(typeof LEGS)[number]['id'], string>> = {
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
export const FIGHTS: Record<(typeof LEGS)[number]['id'], readonly ChaseFightSpec[]> = {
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
export const LEG_LINES: Record<(typeof LEGS)[number]['id'], Pick<Beat, 'who' | 'text' | 'look' | 'aside' | 'landed' | 'counter' | 'way' | 'replies'>> = {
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
                way: 'fence',
                text: 'The shutter is an eyelid. I am about to blink. Over the fence.'
            }
        ]
    }
};
