/**
 * What the opening says and counts, as data: the commands that are harmless or blocked, the
 * beats the husks haunt, and the words each kind of fight ends in. The story and the chase read it.
 */
import { LEGS } from '#lib/visit/street';
import type { DeedVerb } from '#lib/kit/explore';
import type { ChaseFightKind } from '#lib/visit/story/chase/chase-fight';

/** Commands that are safe to use at any point of the opening. */
export const HARMLESS = [
    'help',
    'close',
    'turn',
    'step',
    'ls',
    'status',
    'whoami',
    'pwd',
    'clear',
    'echo',
    'theme',
    'settings',
    'audio',
    'volume',
    'ghost',
    'resume',
    'cat',
    'tree',
    'find',
    'grep',
    'ps',
    'pstree',
    'top',
    'man',
    'history',
    'inventory',
    'inv',
    'use',
    'play',
    'map',
    'look',
    'lookat',
    'lookaway',
    'slots',
    'jobs',
    'logs',
    'trace',
    'hint',
    'lsblk',
    'df',
    'ss',
    'journalctl',
    // the answers to a question the shell has asked (leaving for the plain résumé)
    'y',
    'yes',
    'n',
    'no'
];
/** Commands that would pull you out of the scene. */
export const BLOCKED = [
    'cd',
    'intro',
    'verify',
    'kill',
    'open',
    'climb',
    'walk',
    'listen',
    'take',
    'blackout',
    'go',
    'fail',
    'repair',
    'cordon',
    'uncordon',
    'rebalance',
    'stop',
    'run',
    'hide',
    'enter',
    'mount',
    'umount',
    'systemctl',
    'curl',
    'chmod',
    'ssh',
    'replay',
    'skip',
    'exit',
    'leave'
];

/** The beats in which the city's people are processes: from the turn to the edge. */
export const HUSKED: readonly string[] = ['turned', ...LEGS.map((l) => l.id), 'cliff'];
/** Seconds each of the pack put down buys; and the least left, once there are none behind you. */
export const BOUGHT = 4;
/** Seconds (the world's) between one of the car's sliders going down and the next coming. */
export const SLIDER_GAP = 1.4;
export const REPRIEVE = 3;

/** The Watcher, on the first bare `kill` it lets through. */
export const BARE_KILL = 'You killed one of mine without asking. I let you. Next time, ask properly: sudo. I am listening for it.';

/** What each kind of fight is seen to do as it comes (a deed of the opening, for the world). */
export const COMES: Readonly<Record<ChaseFightKind, DeedVerb>> = {
    pounce: 'pounce',
    strike: 'rush',
    swarm: 'swarm',
    block: 'block',
    slide: 'slide'
};

/** Seconds after the roof's drop begins that the one sliding in the car comes. */
export const SLIDE_AFTER = 0.4;

/** How fast the world runs with one standing in your way: all but stopped. */
export const BLOCK_PACE = 0.04;

/** What is said as each kind of fight ends: killed, evaded, spared by the snow globe, or struck. */
export const FIGHT_LINES: Readonly<Record<ChaseFightKind, Record<'killed' | 'evaded' | 'spared' | 'struck' | 'error', string>>> = {
    pounce: {
        killed: 'it comes apart in the air.',
        evaded: 'it comes down where you were.',
        spared: 'you throw the snow globe. it twists in the air to look, and comes down short.',
        struck: 'it lands on you, all of it, and the world goes white.',
        error: 'it had you.'
    },
    strike: {
        killed: 'you hit it with everything. it is thrown back, tearing apart.',
        evaded: 'its hand closes on the air where you were.',
        spared: 'you throw the snow globe. its hand opens to catch it instead of you.',
        struck: 'its hand closes on you, and the world tilts and goes red.',
        error: 'it had hold of you.'
    },
    swarm: {
        killed: 'the glove sweeps them. they go out together, like a street of lamps.',
        evaded: 'they close on where you were, on each other.',
        spared: 'you throw the snow globe. they stop, all of them, to look into it.',
        struck: 'they are on you, all of them, and the signal tears.',
        error: 'they had you.'
    },
    block: {
        killed: 'it comes apart, and you run through what is left of it.',
        evaded: 'you are past it before it can close.',
        spared: 'you throw the snow globe. it stoops to look, and you go round it.',
        struck: 'you run into it. it holds on, and something in you tears loose getting free.',
        error: 'it would not let you by.'
    },
    slide: {
        killed: 'the last shot takes it. it comes apart, and the car keeps sliding.',
        evaded: 'you are up the aisle and gone before it can come back.',
        spared: 'you throw the snow globe. it stops sliding to look into it.',
        struck: 'it slides in on you, all of it, and the car shudders and goes red.',
        error: 'it had you in the car.'
    }
};

/** The legs of the chase that begin with a look back (not the first: the eyes stay ahead). */
export const LOOKS_BACK: readonly string[] = ['chase2'];
