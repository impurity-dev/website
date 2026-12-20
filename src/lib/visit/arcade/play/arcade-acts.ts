/**
 * What can be done with the arcade's things, and what that leaves behind. The change machine
 * drops tokens into its tray; the claw (a token a grab) drops prizes into its chute; the booth
 * prints a strip into its slot; the jukebox goes from track to track; and what you pick up is
 * carried. The counter takes your tickets as approvals for a just-in-time grant of root (sudo),
 * written into the power glove. Nothing here can fail you out of anything: the tokens are free
 * tonight, the claw always wins on the grab after the first, and the grant needs no tickets.
 *
 * Pure: each word is a function from the room's state (`Floor`, plain data) to what is said
 * and the state after (`Outcome`). Something done that others may follow (the world, sound,
 * the music) is told as a `deed`.
 */
import type { Act, Outcome, Visit } from '#lib/kit/explore';
import { GRANT } from '#lib/kit/shell';
import { ticketLine } from './facts';
import { LESSONS } from '#lib/visit/arcade/cabinets/lessons';
import { CABINETS, findThing, PRIZES, TRACKS, type LiveCabinet, type Spot, type Thing } from '#lib/visit/arcade/room/room';

/** What the room holds and what you carry: plain data. */
export type Floor = {
    /** Tokens in your pocket. */
    tokens: number;
    /** Prizes and the photo strip, in the order you picked them up. */
    carried: readonly string[];
    /** Tokens waiting in the change machine's tray. */
    tray: number;
    /** A prize waiting in the claw's chute. */
    chute: string | undefined;
    /** A strip waiting in the booth's slot. */
    slot: boolean;
    /** Grabs of the claw so far, and prizes won. */
    grabs: number;
    won: number;
    /** The jukebox's track, 1 to 7. */
    track: number;
    /** Tickets from the lessons, for the counter: approvals for the grant. */
    tickets: number;
    /** What each ticket printed, in the order they came: a fact of the owner's. */
    stubs: readonly string[];
};

export const FLOOR: Floor = {
    tokens: 0,
    carried: [],
    tray: 0,
    chute: undefined,
    slot: false,
    grabs: 0,
    won: 0,
    track: 1,
    tickets: 0,
    stubs: []
};

/** What the counter's grant puts in what you carry: the glove, and root in it. */
const GRANTED = 'sudo';

/** Whether FOUR NINES' grant is in the glove. */
const granted = (state: Floor) => state.carried.includes(GRANTED);

/**
 * The tickets over the counter, as approvals for a just-in-time grant of root: written into the
 * glove (one off the rack if you have none). With no tickets it is approved anyway.
 */
export const grant = (state: Floor): Outcome<Floor> => {
    if (granted(state))
        return said(['the grant is in the glove already. its lens burns amber: root, when it comes for you.'], {
            regard: 'glove'
        });
    const approvals = state.tickets;
    const glove = state.carried.includes('glove');
    return said(
        [
            approvals
                ? `you feed ${approvals} ticket${approvals > 1 ? 's' : ''} into the slot. the attendant stamps it without looking up.`
                : 'no tickets? the attendant stamps the request anyway. it was always going to.',
            `  [NINES-PAM] access request #${GRANT.request}`,
            `  approvals: ${approvals}/${LESSONS.length} tickets   approver: ATTENDANT`,
            `  grant: root via sudo   scope: ${GRANT.scope.slice(0, 3).join(' ')}   window: just in time`,
            glove
                ? '  -> written to the glove. its lens turns from blue to amber, slowly.'
                : '  -> written to a glove off the rack, pushed over the counter. its lens burns amber.',
            '(sudo <command> runs it as root. man sudo.)'
        ],
        {
            state: {
                ...state,
                tickets: 0,
                carried: [...state.carried.filter((c) => c !== 'glove'), 'glove', GRANTED]
            },
            regard: 'glove',
            gesture: 'take',
            deed: { verb: 'take', thing: GRANTED }
        }
    );
};

/** The most tokens the tray holds before it wants emptying. */
const TRAY = 3;

/** What each working cabinet shows while its demo runs (their screens come later). */
const DEMOS: Record<LiveCabinet['id'], readonly string[]> = {
    'packet-run': [
        'PACKET RUN wakes up: a packet of light dodges lag spikes down a neon lane, faster and faster, with nowhere to land.',
        'the demo loses at level 3, as if told to, and starts over.'
    ],
    quorum: [
        'QUORUM lights up: three lamps that must agree before the gate opens.',
        'in the demo two agree, the third holds out, and the gate stays shut. then all three, and it opens. nobody was at the controls.'
    ],
    rainline: [
        'RAINLINE roars: a racer on wet neon streets, the city smearing past.',
        'the demo car takes every corner perfectly. there is another car in its mirror the whole way, never closer.'
    ]
};

const said = (lines: string[], more: Partial<Outcome<Floor>> = {}): Outcome<Floor> => ({
    lines,
    ...more
});
const refused = (error: string, more: Partial<Outcome<Floor>> = {}): Outcome<Floor> => ({
    lines: [],
    error,
    ...more
});
const prize = (id: string) => PRIZES.find((p) => p.id === id);
const isCabinet = (id: string) => CABINETS.some((c) => c.id === id);
const tooFar = (verb: string, thing: Thing) => refused(`${verb}: too far. cd ${thing.spot} first.`, { regard: thing.id });
/** The room's own thing, as `act` is handed a thing of any place. */
const ours = (thing: { id: string } | undefined) => (thing ? findThing(thing.id) : undefined);

/** Whether a thing that comes and goes is there now. */
export const present = (state: Floor, id: string) => (id === 'token' ? state.tray > 0 : id === 'prize' ? !!state.chute : id === 'strip' ? state.slot : true);

/** The jukebox moved to `track`: what is said, and the state after. */
const spin = (state: Floor, track: number): Outcome<Floor> =>
    said([`the jukebox clicks, and the needle drops: ${track}. ${TRACKS[track - 1]}.`], {
        state: { ...state, track },
        regard: 'jukebox',
        gesture: 'work',
        deed: { verb: 'use', thing: 'jukebox', detail: track }
    });

const play: Act<Spot, Floor> = ({ here, thing, args }) => {
    const cabinet = ours(thing);
    const game = CABINETS.find((c) => c.id === cabinet?.id);
    if (!cabinet || !game) return refused(`play: ${args[0] ?? '?'}: ${cabinet ? 'not a game' : 'no such game in here'}`);
    if (cabinet.spot !== here) return tooFar('play', cabinet);
    if ('dead' in game) return said(['DEEP STACK stays dark. the note taped across it says: OUT OF ORDER. DO NOT UNPLUG. something inside still ticks.'], { regard: game.id });
    return said([...DEMOS[game.id]], {
        regard: game.id,
        gesture: 'work',
        deed: { verb: 'play', thing: game.id }
    });
};

/** What is said as the loop is told something (its state is the world's, drawn from the deed). */
const RACE = {
    kill: 'you pull the leader’s plug. the halo goes out. the others slow, and wait to be told who they are.',
    partition: 'the loop splits, three and two. neither side can see the other. both go on running, sure of themselves.',
    heal: 'the cut closes. the small side learns what the large one decided, and what it ran for nothing.',
    retry: 'the lap is run again from the line. the first one is not spoken of.'
} as const;
type Race = keyof typeof RACE;
const RACES = Object.keys(RACE) as Race[];

const race = (word: string | undefined): Outcome<Floor> => {
    const verb = RACES.find((r) => r === word);
    if (!verb)
        return refused(`use track: ${word ?? '?'}: say one of ${RACES.join(', ')}`, {
            regard: 'track'
        });
    return said([RACE[verb]], {
        regard: 'track',
        gesture: 'work',
        deed: { verb: 'use', thing: 'track', detail: RACES.indexOf(verb) }
    });
};

const use: Act<Spot, Floor> = (ctx) => {
    const { here, state, args } = ctx;
    const thing = ours(ctx.thing);
    const id = args[0] ?? '';
    if (thing && isCabinet(thing.id)) return play(ctx);
    if (!thing && state.carried.includes(id)) return said([`you turn the ${id} over in your hands. it was waiting for you.`]);
    if (!thing) return refused(`use: ${id || '?'}: nothing called that in here (try ls)`);
    if (thing.spot !== here) return tooFar('use', thing);
    switch (thing.id) {
        case 'changer':
            if (state.tray >= TRAY)
                return said(['the tray is full of tokens already. take token.'], {
                    regard: 'token'
                });
            return said(['clunk. a token drops into the tray. free play tonight. no one counts them.'], {
                state: { ...state, tray: state.tray + 1 },
                regard: 'token',
                gesture: 'work',
                deed: { verb: 'use', thing: 'changer' }
            });
        case 'claw': {
            if (!state.tokens)
                return refused('the claw wants a token. the change machine is by the window: cd change', {
                    regard: 'claw'
                });
            if (state.chute) return said([`take the ${state.chute} from the chute first.`], { regard: 'prize' });
            const grabs = state.grabs + 1;
            // the first grab slips; every one after holds
            if (grabs === 1)
                return said(['the claw drops, closes, lifts ... and lets go at the very top, as if on purpose.'], {
                    state: { ...state, tokens: state.tokens - 1, grabs },
                    regard: 'claw',
                    gesture: 'work',
                    deed: { verb: 'use', thing: 'claw', detail: 0 }
                });
            const chute = PRIZES[state.won % PRIZES.length].id;
            return said(['the claw drops, closes, lifts, and holds. it does not let go again.', `a ${chute} tumbles into the chute.`], {
                state: { ...state, tokens: state.tokens - 1, grabs, chute, won: state.won + 1 },
                regard: 'prize',
                gesture: 'work',
                deed: { verb: 'use', thing: 'claw', detail: 1 }
            });
        }
        case 'booth':
            if (state.slot)
                return said(['your strip is waiting in the slot. take strip.'], {
                    regard: 'strip'
                });
            return said(
                [
                    'you duck in and draw the curtain. LOOK AT THE LENS.',
                    'flash. flash. flash. flash. it stops one short of what you expect.',
                    'outside, a strip slides into the slot, still warm.'
                ],
                {
                    state: { ...state, slot: true },
                    regard: 'strip',
                    gesture: 'work',
                    deed: { verb: 'use', thing: 'booth' }
                }
            );
        case 'jukebox': {
            if (args[1] === undefined) return spin(state, (state.track % TRACKS.length) + 1);
            const n = Number(args[1]);
            if (!Number.isInteger(n) || n < 1 || n > TRACKS.length) return refused(`use jukebox: pick a track from 1 to ${TRACKS.length} (cat jukebox)`);
            if (n === state.track) return said([`${n}. ${TRACKS[n - 1]} is playing already.`]);
            return spin(state, n);
        }
        case 'track':
            return race(args[1]);
        case 'bell':
            return said(['ding. nothing answers. then, far off, something does.'], {
                regard: 'bell',
                gesture: 'work',
                deed: { verb: 'use', thing: 'bell' }
            });
        case 'prizes':
        case 'slot':
        case 'attendant':
            return grant(state);
        default:
            return said([thing.use ?? `there is nothing to do with the ${thing.id} but look.`], {
                regard: thing.id
            });
    }
};

const take: Act<Spot, Floor> = (ctx) => {
    const { here, state, args } = ctx;
    const id = args[0] ?? '';
    if (state.carried.includes(id) || (id === 'token' && state.tokens && !state.tray)) return said([`you have the ${id} already.`]);
    const thing = ours(ctx.thing);
    if (!thing)
        return refused(
            id === 'token'
                ? 'take: no token in the tray. use changer first.'
                : id === 'prize'
                  ? 'take: the chute is empty. the claw fills it.'
                  : id === 'strip'
                    ? 'take: the slot is empty. the booth prints strips.'
                    : `take: ${id || '?'}: nothing called that in here (try ls)`
        );
    if (thing.spot !== here) return tooFar('take', thing);
    const taken = (lines: string[], state: Floor): Outcome<Floor> =>
        said(lines, {
            state,
            regard: thing.id,
            gesture: 'take',
            deed: { verb: 'take', thing: thing.id }
        });
    switch (thing.id) {
        case 'token':
            return taken([state.tray > 1 ? `you scoop up ${state.tray} tokens.` : 'you pocket the token.'], {
                ...state,
                tokens: state.tokens + state.tray,
                tray: 0
            });
        case 'prize': {
            const got = state.chute!;
            return taken([`you take the ${got}. ${prize(got)!.look}`], {
                ...state,
                chute: undefined,
                carried: [...state.carried, got]
            });
        }
        case 'strip':
            return taken(['you take the strip. four frames of you, blinking.'], {
                ...state,
                slot: false,
                carried: [...state.carried.filter((c) => c !== 'strip'), 'strip']
            });
        case 'prizes':
            return grant(state);
        case 'glove':
            return taken(
                ['you take a power glove. its lens wakes as it closes round, and settles to a dim blue, like an eye.', 'no grant loaded. the counter takes tickets: use slot.'],
                { ...state, carried: [...state.carried, 'glove'] }
            );
        default:
            return said([thing.keep ?? `you leave the ${thing.id} where it is.`], {
                regard: thing.id
            });
    }
};

const inv: Act<Spot, Floor> = ({ state }) =>
    said(
        !state.tokens && !state.tickets && !state.carried.length
            ? ['your pockets are empty. they were checked.']
            : [
                  'you carry:',
                  ...(state.tokens ? [`  ${state.tokens} token${state.tokens > 1 ? 's' : ''}`] : []),
                  ...(state.tickets ? [`  ${state.tickets} ticket${state.tickets > 1 ? 's' : ''}`] : []),
                  ...state.carried.filter((c) => c !== GRANTED).map((c) => `  ${NAMES[c] ?? `a ${c}`}${c === 'glove' && granted(state) ? ' [sudo]' : ''}`)
              ]
    );

/** The arcade's own words. */
/** The words the arcade answers to (typed by the visitor, so not `DeedVerb`s: `get` and `inv` are not deeds). */
export type ActWord = 'use' | 'take' | 'get' | 'play' | 'inv' | 'inventory';

export const ACTS: Readonly<Record<ActWord, Act<Spot, Floor>>> = {
    use,
    take,
    get: take,
    play,
    inv,
    inventory: inv
};

/** What you carry, as said in a list. */
const NAMES: Record<string, string> = {
    strip: 'a photo strip',
    glove: 'a power glove'
};

/** How what you carry, or what has turned up, looks (or reads). */
export const describe = (state: Floor, id: string, reading: boolean): string[] | undefined => {
    if ((id === 'ticket' || id === 'tickets') && state.stubs.length)
        return reading
            ? state.stubs.map((fact, i) => ticketLine(i + 1, fact))
            : [
                  `${state.stubs.length} ticket stub${state.stubs.length > 1 ? 's' : ''}, each printed with a line FOUR NINES should not have known, and was glad to. cat ticket reads them.`
              ];
    if (id === 'glove' && granted(state))
        return reading
            ? [`/etc/sudoers.d/visitor: visitor ALL=(root) ${GRANT.scope.join(', ')}`]
            : ['the power glove, its lens burning amber: the grant is loaded. sudo, when it comes.'];
    if (id === 'token' && (state.tokens || state.tray)) return reading ? ['FOUR NINES', 'ALWAYS OPEN'] : [findThing('token')!.look];
    if (id === 'strip' && (state.slot || state.carried.includes('strip')))
        return reading ? ['four frames of you, blinking.', 'along the bottom: FOUR NINES · PHOTO'] : [findThing('strip')!.look];
    if (id === 'prize' && state.chute) return [`a ${state.chute}, in the chute. ${prize(state.chute)!.look}`];
    if (id === 'jukebox' && reading) return TRACKS.map((name, i) => `${i + 1 === state.track ? '>' : ' '} ${i + 1}. ${name}`);
    const won = state.carried.includes(id) ? prize(id) : undefined;
    if (won) return reading ? ['a little card: FOUR NINES · THANK YOU FOR PLAYING'] : [won.look];
    return undefined;
};

/** A line worth trying next: whatever is waiting to be picked up, or used, where you stand. */
export const suggest = (_: Visit<Spot>, here: Spot, state: Floor): string | undefined => {
    if (here === 'change' && state.tray) return 'take token';
    if (here === 'claw' && state.chute) return 'take prize';
    if (here === 'claw' && state.tokens) return 'use claw';
    if (here === 'booth' && state.slot) return 'take strip';
    return undefined;
};
