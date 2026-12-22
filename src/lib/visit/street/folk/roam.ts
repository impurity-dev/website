/**
 * The street, where a new arrival may wander before anything notices them: a few spots to
 * walk to, shady alleys off it, something to read at each, things to look at, the arcade at one end and a shutter
 * down across the other, with no way out. A place like any other (`kit/explore`): this
 * is only what is in it.
 */
import type { PlaceDef, Thing } from '#lib/kit/explore';
import { drink, eat, ESPRESSO_CARD, FED, HOURS, NOODLE_MENU, use, type Fed } from '#lib/visit/street/buildings/stall-menus';

export const SPOTS = ['mouth', 'stall', 'cafe', 'lane1', 'alley', 'backalley', 'lane2', 'door'] as const;
export type Spot = (typeof SPOTS)[number];

/** The spots at the side alleys: walked to only by someone who looks for them. */
const ALLEY_SPOTS: readonly Spot[] = ['lane1', 'alley', 'backalley', 'lane2'];

/** What the head can be turned to in the street: a spot, or a thing seen from anywhere. */
export const LOOKS = [...SPOTS, 'arcade', 'signs', 'lanterns', 'vending', 'wires', 'rail', 'shutter', 'cook', 'barista', 'machine', 'people', 'dogs', 'eye'] as const;
export type LookId = (typeof LOOKS)[number];

/** Said, quietly, as one more place is reached. */
const UNEASE = ['A lamp high on the tower behind you came on, and went off again.', 'Every sign in the street flickered at once. Then only one.'];

/** Words that name the city beyond the street, or a way out of it: none open from here. */
const CITY = /^\/?(?:~\/)?(about|experience|projects|skills|contact|city|gates?|harbour|edge|tower|out|exit)\/?$/;

const THINGS: readonly Thing<Spot>[] = [
    {
        id: 'jack.log',
        spot: 'mouth',
        aim: 'mouth',
        look: 'your rig’s log of where the uplink came out.',
        text: ['uplink opened here.', 'rain temperature: 37.0 C', '(that is the temperature of a body)']
    },
    {
        id: 'menu.txt',
        spot: 'stall',
        aim: 'stall',
        look: 'the stall’s menu, chalked on a board under the awning.',
        text: NOODLE_MENU,
        verb: 'eat'
    },
    {
        id: 'espresso.txt',
        spot: 'cafe',
        aim: 'cafe',
        look: 'the espresso bar’s card, in a brass stand on the counter.',
        text: ESPRESSO_CARD,
        verb: 'drink'
    },
    {
        id: 'wall.txt',
        spot: 'alley',
        aim: 'alley',
        look: 'chalk and marker on the brick at the alley’s mouth.',
        text: ['NO PHOTOS · NO NAMES', 'under it, in another hand: it already has yours', 'a tally of marks. the last one starts high, and is dragged down to the ground']
    },
    {
        id: 'notice.txt',
        spot: 'backalley',
        aim: 'backalley',
        look: 'a notice pasted beside the lit back door, curling in the damp.',
        text: ['REPAIRS · MEMORY, SECOND HAND, TESTED', 'knock twice. if the light goes out, do not knock again.']
    },
    {
        id: 'hours.txt',
        spot: 'door',
        aim: 'door',
        look: 'the hours, on a brass plate by the doors.',
        text: ['FOUR NINES · AMUSEMENTS', HOURS, 'scratched into the frame: M. KAY WAS HERE', 'under it, deeper: DO NOT LOOK UP']
    },
    {
        id: 'arcade',
        names: ['nines'],
        look: 'FOUR NINES. the whole front is light: cabinets glowing behind the glass, a jingle leaking out.'
    },
    {
        id: 'signs',
        look: 'signs stacked down every wall, Japanese and English, humming. one of them is out of step.'
    },
    {
        id: 'lanterns',
        look: 'paper lanterns strung across the street, swaying a little in no wind at all.'
    },
    {
        id: 'vending',
        look: 'vending machines, lit and humming. a can drops in one. nobody is there.'
    },
    { id: 'wires', look: 'wires slung roof to roof, thick with years of other wires.' },
    {
        id: 'rail',
        look: 'an elevated rail crosses the far end, a storey up. every little while a train goes over, and its windows light the whole road.'
    },
    {
        id: 'shutter',
        look: 'a steel shutter rolled down across the end of the street, a barrier striped before it. ROAD CLOSED, in two languages. nobody has opened it in a long time.'
    },
    {
        id: 'cook',
        spot: 'stall',
        look: 'the cook keeps eight pots going and none of them waits on another. the steam takes the light from every sign.',
        verb: 'eat'
    },
    {
        id: 'barista',
        spot: 'cafe',
        look: 'the barista knocks out the grounds and levels the next dose, timing every shot, in no hurry at all.',
        verb: 'drink'
    },
    {
        id: 'machine',
        spot: 'cafe',
        look: 'a brass lever machine, domed and polished, older than anything else in the street.'
    },
    {
        id: 'people',
        names: ['passers-by', 'crowd'],
        look: 'people going by in the rain, under clear umbrellas with lit rims. nobody meets your eye.'
    },
    {
        id: 'dogs',
        names: ['dog', 'robot'],
        look: 'dogs on leads and off them, and two of bare metal. the metal ones keep stopping at the dark alley, and staring in. by the stall, a brown one waits to be noticed.'
    },
    {
        id: 'eye',
        names: ['tower'],
        look: 'the top of the tower is lost in cloud. you look away first, without deciding to.'
    }
];

export const STREET: PlaceDef<Spot, Fed> = {
    id: 'street',
    root: '/mnt/street',
    spots: SPOTS,
    start: 'mouth',
    called: {
        mouth: 'the shut end of the street',
        cafe: 'the espresso bar',
        lane1: 'the first long alley, on the right',
        alley: 'the alley’s mouth',
        backalley: 'the back alley',
        lane2: 'the second long alley, on the left',
        door: "the arcade's door"
    },
    views: {
        mouth: 'the shut end of the street: the shutter down behind you, the street running on to the arcade’s light.',
        stall: 'a noodle stall under a striped awning, steam curling off the pot, stools along the counter.',
        cafe: 'an old Italian espresso bar: dark wood, a marble counter, a brass machine breathing steam under a green awning.',
        lane1: 'a long alley on the right, so deep and so dark the far end is only a guess. a lamp somewhere in it gutters.',
        alley: 'an alley with no light in it at all. three steps in, there is nothing. your eyes keep trying, and then something far back blinks.',
        backalley: 'a back alley, dripping. at its end a door with a light on behind it, and no handle on this side.',
        lane2: 'a long alley on the left, a light far in it flickering over wet brick, and no sound but the drip.',
        door: 'FOUR NINES’ glass doors, warm light behind them and a jingle leaking out.'
    },
    things: THINGS,
    aliases: {
        '..': 'mouth',
        '/': 'mouth',
        '~': 'mouth',
        start: 'mouth',
        coffee: 'cafe',
        caffe: 'cafe',
        espresso: 'cafe'
    },
    ways: [
        {
            words: ['arcade', 'nines'],
            from: 'door',
            to: 'enter',
            line: 'the glass doors slide open. warm air, and music.',
            near: 'the doors are open. cd arcade again to go in.'
        }
    ],
    shut: {
        test: CITY,
        error: 'no route: the street is shut at this end. (skip tutorial goes straight to the city)',
        aim: 'shutter'
    },
    initial: FED,
    acts: { eat, drink, use },
    help: [
        'ls            what you can make out      cat <file>   read what is here',
        'eat           a bowl, at the stall       drink        a cup, at the espresso bar',
        'cd <place>    walk there                 look <thing> turn your head',
        'pwd           where you are              skip tutorial  straight to the city'
    ],
    notes: ['at the end of the street: the arcade, FOUR NINES. it is open.', 'behind you: a shutter down across the street. there is no other way out.'],
    firstVisit: (_, count) => UNEASE[count - 1],
    suggest: (visit, here) => {
        if (!visit.listed && !visit.visited.length) return 'ls';
        const file = THINGS.find((t) => t.spot === here && t.text);
        if (here !== 'mouth' && file && !visit.read.includes(file.id)) return `cat ${file.id}`;
        // the alleys are there to be found: never led into
        const next = SPOTS.find((s) => s !== here && s !== 'mouth' && !ALLEY_SPOTS.includes(s) && !visit.visited.includes(s));
        return next && next !== 'door' ? `cd ${next}` : 'cd arcade';
    }
};
