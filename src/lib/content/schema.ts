/**
 * What each content file may contain. The checks exist so that a typo in a JSON file is
 * reported by name, instead of silently dropping something from the site.
 */

export type Field = {
    kind: 'text' | 'list';
    optional?: boolean;
    /** Longest allowed string (for lists, each entry). */
    max?: number;
    /** Most entries in a list. */
    maxItems?: number;
    /** Drawn in the 3D voxel font, so limited to its characters. */
    voxel?: boolean;
};

export type Shape = Record<string, Field>;

const text = (rules: Omit<Field, 'kind'> = {}): Field => ({ kind: 'text', ...rules });
const list = (rules: Omit<Field, 'kind'> = {}): Field => ({ kind: 'list', ...rules });
const shown = (max: number) => text({ max, voxel: true });

export const SHAPES = {
    profile: {
        name: shown(28),
        headline: shown(34),
        focus: text({ max: 48 }),
        summary: text({ max: 420 }),
        bio: list({ max: 60, maxItems: 3, voxel: true })
    },
    metrics: {
        value: text({ max: 10 }),
        label: text({ max: 60 }),
        org: text({ optional: true, max: 28 })
    },
    experience: {
        company: shown(28),
        role: shown(36),
        period: shown(24),
        summary: text({ optional: true }),
        highlights: list({ max: 60, maxItems: 3, voxel: true }),
        more: list({ optional: true })
    },
    projects: {
        name: shown(22),
        org: { ...shown(28), optional: true },
        description: shown(72),
        tech: list({ max: 22, maxItems: 4, voxel: true })
    },
    skills: {
        category: text({ max: 48 }),
        /** The short name the 3D Helix and its font can fit. */
        label: shown(18),
        items: list({ max: 44, maxItems: 20 })
    },
    expertise: {
        name: text({ max: 48 })
    },
    distributed: {
        title: text({ max: 48 }),
        detail: text({ max: 220 }),
        org: text({ optional: true, max: 28 })
    },
    education: {
        degree: shown(30),
        focus: text({ optional: true }),
        school: shown(30),
        period: shown(24)
    },
    certifications: {
        name: shown(34),
        issuer: text({ optional: true }),
        year: { ...shown(12), optional: true }
    },
    publications: {
        title: shown(60),
        venue: shown(30),
        year: { ...shown(12), optional: true },
        note: text({ optional: true })
    },
    awards: {
        title: shown(30),
        detail: { ...shown(30), optional: true }
    },
    contact: {
        label: shown(20),
        value: shown(40),
        href: text({ optional: true })
    }
} satisfies Record<string, Shape>;

export type Section = keyof typeof SHAPES;

/** An email address or a phone number, which only belong on a contact line, if anywhere. */
const PERSONAL = /[\w.+-]+@[\w-]+\.\w+|\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/;

const checkString = (value: unknown, field: Field, where: string, canDraw: (char: string) => boolean): string[] => {
    if (typeof value !== 'string' || !value.trim()) return [`${where}: expected some text`];
    const problems: string[] = [];
    if (field.max && value.length > field.max) problems.push(`${where}: ${value.length} characters, the limit is ${field.max}`);
    if (field.voxel) {
        const missing = [...new Set(value)].filter((c) => !canDraw(c));
        if (missing.length) problems.push(`${where}: the 3D font cannot draw ${missing.map((c) => `"${c}"`).join(' ')}`);
    }
    return problems;
};

/** Every problem with one entry of a section, each naming where it is. */
export const checkEntry = (section: Section, entry: unknown, where: string, canDraw: (char: string) => boolean): string[] => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) return [`${where}: expected an object`];
    const shape: Shape = SHAPES[section];
    const record = entry as Record<string, unknown>;
    const problems: string[] = [];

    for (const key of Object.keys(record)) {
        if (key !== 'hidden' && !Object.hasOwn(shape, key)) problems.push(`${where}: unknown field "${key}" (expected ${Object.keys(shape).join(', ')} or hidden)`);
    }
    for (const [key, field] of Object.entries(shape)) {
        const value = record[key];
        const at = `${where} > ${key}`;
        if (value === undefined) {
            if (!field.optional) problems.push(`${at}: missing`);
        } else if (field.kind === 'text') {
            problems.push(...checkString(value, field, at, canDraw));
        } else if (!Array.isArray(value)) {
            problems.push(`${at}: expected a list, like ["one", "two"]`);
        } else {
            if (field.maxItems && value.length > field.maxItems) problems.push(`${at}: ${value.length} entries, the limit is ${field.maxItems}`);
            value.forEach((item, i) => problems.push(...checkString(item, field, `${at}[${i + 1}]`, canDraw)));
        }
    }
    if (section !== 'contact' && PERSONAL.test(JSON.stringify(record))) problems.push(`${where}: looks like an email address or phone number; keep those out`);
    return problems;
};
