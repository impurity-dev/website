import { RESUME, type Resume } from './resume';

/**
 * The places you can travel to. `hub` is the cluster on the black sea; every other
 * location is a realm of its own, reached through a portal and themed by one colour.
 * Shared by the terminal (`ls`, `cd`, arrival text) and the viewport (realms, portals).
 */

export type Rgb = [number, number, number];

export const HUB_ID = 'hub';

/** The sections of the résumé, each a realm of its own (and a door in the city). */
const SECTION_IDS = ['about', 'experience', 'projects', 'skills', 'contact'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** Whether a word names a section. */
export const isSectionId = (word: string): word is SectionId => (SECTION_IDS as readonly string[]).includes(word);

export type Location = {
    id: SectionId | typeof HUB_ID;
    title: string;
    /** One-line flavour shown under the title. */
    tagline: string;
    /** The realm's central colour (linear RGB, 0..1). */
    accent: Rgb;
};

export const LOCATIONS: readonly Location[] = [
    {
        id: HUB_ID,
        title: 'THE PANOPTICON',
        tagline: 'everything routes through here',
        accent: [1, 0.05, 0.08]
    },
    {
        id: 'about',
        title: 'THE CORTEX',
        tagline: 'who is inside the machine',
        accent: [0.62, 0.25, 1]
    },
    {
        id: 'experience',
        title: 'THE ARCHIVE',
        tagline: 'every place this signal has run',
        accent: [1, 0.62, 0.12]
    },
    {
        id: 'projects',
        title: 'THE FOUNDRY',
        tagline: 'things that were built',
        accent: [0.1, 0.9, 1]
    },
    {
        id: 'skills',
        title: 'THE HELIX',
        tagline: 'what the code is made of',
        accent: [0.22, 1, 0.35]
    },
    { id: 'contact', title: 'THE SIGNAL', tagline: 'open a channel', accent: [0.75, 0.9, 1] }
];

/** Destinations reachable from the hub (every location but the hub itself). */
export const DESTINATIONS = LOCATIONS.filter((l): l is Location & { id: SectionId } => l.id !== HUB_ID);

/** The crew's hideout: part of the opening only, so it is nowhere you can `cd` to. */
export const HIDEOUT: Omit<Location, 'id'> & { id: 'safehouse' } = {
    id: 'safehouse',
    title: 'THE LEAK',
    tagline: 'no pointer leads here',
    // our green (`OURS`): the way in is the crew's portal, and the trip is in its colour
    accent: [0.15, 1, 0.4]
};

export const getLocation = (id: string): Location | typeof HIDEOUT | undefined => (id === HIDEOUT.id ? HIDEOUT : LOCATIONS.find((location) => location.id === id));

/** A section's path for display (in the owner's home); the hub is `/`. */
export const locationPath = (id: string) => (id === HUB_ID ? '/' : `/home/tyler/${id}`);

/** `[r, g, b]` in 0..1 → `#rrggbb`. */
export const toHex = ([r, g, b]: Rgb) =>
    `#${[r, g, b]
        .map((v) =>
            Math.round(Math.min(1, Math.max(0, v)) * 255)
                .toString(16)
                .padStart(2, '0')
        )
        .join('')}`;

/** A titled list, left out entirely when it has nothing in it. */
const titled = (title: string, lines: string[]) => (lines.length ? [`${title}:`, ...lines] : []);
const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ');

/** What the terminal prints on arriving somewhere: the resume content for that realm. */
export const locationDetails = (id: string, resume: Resume = RESUME): string[] => {
    switch (id) {
        case HUB_ID:
            return [
                'five services, and the Watcher in the Rain over them. listen <section> to find its building, or cd /home/tyler/<section> to go straight in.',
                "each district holds something for the last fight ('inventory'). ready or not: 'blackout'."
            ];
        case 'about':
            return [
                resume.profile.name,
                `${resume.profile.headline} // ${resume.profile.focus}`,
                resume.profile.summary,
                ...titled(
                    'DISTRIBUTED SYSTEMS',
                    resume.distributed.map((d) => `  - ${d.title}: ${d.detail}`)
                ),
                ...titled(
                    'EDUCATION',
                    resume.education.map((e) => `  ${joined(e.degree, e.focus, e.school)}  (${e.period})`)
                ),
                ...titled(
                    'CERTIFICATIONS',
                    resume.certifications.map((c) => `  ${joined(c.name, c.issuer, c.year)}`)
                ),
                ...titled(
                    'PUBLICATIONS',
                    resume.publications.map((p) => `  ${joined(p.title, p.venue, p.year, p.note)}`)
                ),
                ...titled(
                    'AWARDS',
                    resume.awards.map((a) => `  ${joined(a.title, a.detail)}`)
                )
            ];
        case 'experience':
            return resume.experience.flatMap((job) => [
                `${job.role} @ ${job.company}  (${job.period})`,
                ...(job.summary ? [`  ${job.summary}`] : []),
                ...[...job.highlights, ...(job.more ?? [])].map((h) => `  - ${h}`)
            ]);
        case 'projects':
            return resume.projects.flatMap((p) => [`${p.name}${p.org ? ` (${p.org})` : ''}: ${p.description}`, ...(p.tech.length ? [`  [${p.tech.join(', ')}]`] : [])]);
        case 'skills':
            return [
                ...titled('CORE EXPERTISE', resume.expertise.length ? [`  ${resume.expertise.map((e) => e.name).join(' | ')}`] : []),
                ...resume.skills.map((g) => `${g.category}: ${g.items.join(', ')}`)
            ];
        case 'contact':
            return resume.contact.map((c) => `${c.label.padEnd(10)} ${c.href ?? c.value}`);
        default:
            return [];
    }
};
