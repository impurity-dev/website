/**
 * The three cards of the landing page, as data: what each says, how it is coloured, and the word
 * that chooses it in the terminal. The page's components and the terminal both read this one
 * table, so a card is described once.
 */
export type CardName = 'plain' | 'hack' | 'soon';

/** What choosing a card came to: it began, the machine is still being checked, or it is not built. */
export type Chosen = 'going' | 'loading' | 'soon';

export type CardSpec = Readonly<{
    name: CardName;
    /** The word that chooses it in the terminal. */
    command: string;
    /** Its colour as `r g b`, for the cells and the glows made from it. */
    rgb: string;
    /** Its colour as `#rrggbb`, for the canvas that draws its hexes. */
    tint: string;
    /** The colour of its small label and of its last line. */
    tagColour: string;
    goColour: string;
    tag: string;
    title: string;
    about: string;
    /** Its last line, and what follows it. */
    go: string;
    mark: 'arrow' | 'cursor' | 'dots';
    /** One line for the terminal's `ls`. */
    listing: string;
    /** The art's background, and how bright the art rests (red is far less luminous than the others). */
    artBackground: string;
    restBrightness: number;
}>;

export const CARDS: readonly CardSpec[] = [
    {
        name: 'plain',
        command: 'resume',
        rgb: '74 242 161',
        tint: '#4af2a1',
        tagColour: '#ffb454',
        goColour: '#4af2a1',
        tag: 'Recommended for recruiters',
        title: 'Read the résumé',
        about: 'The straight facts: experience, systems and skills on one page. Prints cleanly.',
        go: 'cat resume',
        mark: 'arrow',
        listing: 'Read the résumé: the straight facts on one page',
        artBackground: '#040705',
        restBrightness: 0.8
    },
    {
        name: 'hack',
        command: 'hack',
        rgb: '255 42 60',
        tint: '#ff2a3c',
        tagColour: '#ff6b76',
        goColour: '#4ade80',
        tag: 'The experience',
        title: 'Hack the résumé',
        about: 'The same résumé, built as a 3D cyberpunk world you explore from a terminal.',
        go: '> connect',
        mark: 'cursor',
        listing: 'Hack the résumé: a 3D cyberpunk world, from a terminal',
        artBackground: '#07020a',
        restBrightness: 1.35
    },
    {
        name: 'soon',
        command: 'roll',
        rgb: '255 214 58',
        tint: '#ffd63a',
        tagColour: '#ffd63a',
        goColour: '#ffd63a',
        tag: 'Coming soon',
        title: 'Recruiters & Résumés',
        about: 'The same résumé as a tabletop adventure: roll for initiative, level up through every role.',
        go: '> rolling a d20',
        mark: 'dots',
        listing: 'Recruiters & Résumés: coming soon',
        artBackground: 'radial-gradient(circle at 50% 55%, rgb(255 214 58 / 0.08), transparent 62%), #080704',
        restBrightness: 0.8
    }
];

export const cardOf = (name: CardName): CardSpec => CARDS.find((card) => card.name === name)!;
