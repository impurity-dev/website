/**
 * The noodle stall and the espresso bar: still a stall and a bar, but their menus speak the
 * owner's résumé, and a quick bowl or a cup there leaves you a fact or two of it and a command
 * kept for the rest of the visit (`pstree` from the noodles, `top` from the espresso). Every
 * résumé word is read from `#lib/content`, never typed here. Pure.
 */
import { RESUME, type DistributedWork } from '#lib/content/resume';
import type { Act, Outcome } from '#lib/kit/explore';
import type { Learnable } from '#lib/kit/shell';
import type { Spot } from '#lib/visit/street/folk/roam';

/** What you have had in the street. */
export type Fed = { ate: boolean; drank: boolean };

export const FED: Fed = { ate: false, drank: false };

const metric = (test: RegExp) => RESUME.metrics.find((m) => test.test(m.label)) ?? RESUME.metrics[0];
const work = (test: RegExp): DistributedWork => RESUME.distributed.find((d) => test.test(d.title)) ?? RESUME.distributed[0];
const skill = (test: RegExp) => RESUME.skills.flatMap((g) => g.items).find((i) => test.test(i));

const LATENCY = metric(/latency/i);
const RECOVERY = metric(/recovery/i);
const AVAILABILITY = metric(/availability/i);
const EVENTS = work(/event/i);
const GRAPH = work(/reasoned|graph/i);
const REGIONS = work(/region/i);
const KAFKA = skill(/^kafka$/i) ?? 'Kafka';

/** The résumé facts each gives, as printed: what was eaten or drunk, then what it left behind. */
export const NOODLE_FACTS = [`${EVENTS.title}: ${EVENTS.detail}`, `${GRAPH.title}: ${GRAPH.detail}`];
export const ESPRESSO_FACTS = [`${LATENCY.value} ${LATENCY.label}`, `${RECOVERY.value} ${RECOVERY.label}`];

/** The arcade's hours, on the brass plate by its doors: the owner's availability, kept as a promise. */
export const HOURS = `HOURS: ALWAYS OPEN. ${AVAILABILITY.value} OF THE YEAR. THE REST IS NOT DISCUSSED`;

/** The stall's chalked menu: dishes, named for what the owner has built. The last line is the tab (`hidden`). */
export const NOODLE_MENU = [
    `NOODLES · OPEN LATE · ${AVAILABILITY.value} OF NIGHTS`,
    `shoyu · miso · black garlic · ${KAFKA.toLowerCase()} broth (event-driven: it never stops simmering)`,
    `${REGIONS.title}: the same bowl, from any counter`,
    "on the regulars' board, one tab: 11408 bowls, all paid"
];

/** The espresso bar's card. The last line is its own (`hidden`). */
export const ESPRESSO_CARD = [
    'CAFFÈ NOTTURNO · SINCE BEFORE THE RAIN',
    `ristretto · ${LATENCY.value} quicker pull · espresso · macchiato · cappuccino · affogato`,
    `house rule: a spoiled shot is remade ${RECOVERY.value} faster than anywhere else in the city.`,
    'pulled once. no retries.'
];

const learned = (name: Learnable) => `+ learned: ${name}   (man ${name})`;

const fed = (lines: string[], state: Fed, verb: 'eat' | 'drink'): Outcome<Fed> => ({
    lines,
    state,
    regard: verb === 'eat' ? 'cook' : 'machine',
    gesture: 'take',
    deed: { verb, thing: verb === 'eat' ? 'noodles' : 'espresso' }
});

/** A quick bowl at the stall: two facts, and `pstree`. */
export const eat: Act<Spot, Fed> = ({ here, state }) => {
    if (here !== 'stall') return { lines: [], error: 'eat: nothing to eat here. the noodle stall: cd stall' };
    if (state.ate) return { lines: ['you have had your bowl. the cook is already ladling the next.'] };
    return fed(
        [
            'the cook slides a bowl over without a word. you eat standing, quick, in the steam. the cook does not breathe.',
            ...NOODLE_FACTS.map((f) => `  ${f}`),
            'the strands run back, each to the one before it, all the way down into the pot.',
            learned('pstree')
        ],
        { ...state, ate: true },
        'eat'
    );
};

/** A cup at the bar: two facts, and `top`. */
export const drink: Act<Spot, Fed> = ({ here, state }) => {
    if (here !== 'cafe') return { lines: [], error: 'drink: nothing to drink here. the espresso bar: cd cafe' };
    if (state.drank)
        return {
            lines: ['your cup is empty. the barista is already levelling the next dose, for whoever is next.']
        };
    return fed(
        [
            'the barista pulls a ristretto and sets it on the marble. you take it in one, at the counter.',
            ...ESPRESSO_FACTS.map((f) => `  ${f}`),
            'the street sharpens. you can tell what is busiest, at a glance, and what is not moving.',
            learned('top')
        ],
        { ...state, drank: true },
        'drink'
    );
};

/** `use`: the stall's cook or the bar's machine serve you; anything else only looks back. */
export const use: Act<Spot, Fed> = (ctx) => {
    const id = ctx.thing?.id ?? ctx.args[0] ?? '';
    if (['cook', 'menu.txt', 'stall', 'noodles'].includes(id)) return eat(ctx);
    if (['machine', 'barista', 'espresso.txt', 'cafe', 'espresso', 'coffee'].includes(id)) return drink(ctx);
    if (!ctx.thing) return { lines: [], error: `use: ${id || '?'}: nothing called that here (try ls)` };
    return {
        lines: [`there is nothing to do with the ${ctx.thing.id} but look.`],
        regard: ctx.thing.id
    };
};

/** What the command each teaches is, by what was had. */
export const TEACHES: Record<'eat' | 'drink', Learnable> = { eat: 'pstree', drink: 'top' };
