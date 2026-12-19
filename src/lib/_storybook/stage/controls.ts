/**
 * Controls for a story: each is one thing you can change about the part shown. Every control says
 * whose it is: a variable of the class on show (`owner: 'class'`, and `on` says where it lives),
 * or something only this story does to show it (`owner: 'showcase'`). Storybook groups them so
 * the two are never mixed (`argTypesOf`). Pure.
 */

export type Value = number | boolean | string;
export type Values = Record<string, Value>;

export type Control = {
    /** The arg's name. */
    name: string;
    owner: 'class' | 'showcase';
    /** For the class's: where it lives, as it would be written (`Beam.set({ power })`). */
    on?: string;
    /** For the class's: the class it is on, when that is not the thing shown (its skin, say). */
    of?: string;
    doc: string;
    value: Value;
    kind: 'number' | 'boolean' | 'color' | 'select' | 'text';
    min?: number;
    max?: number;
    step?: number;
    options?: readonly string[];
    /**
     * Read each frame, so a change is seen at once. Otherwise the part is made again when it
     * changes (it is something its constructor takes).
     */
    live?: boolean;
};

/** What else a control says: where it lives (a class's), and whether it is read each frame. */
type Spec = { on?: string; of?: string; live?: boolean };

/** How a story says whose its controls are: `of('Beam')` for the class on show. */
export const controlsFor = (owner: Control['owner']) => ({
    number: (name: string, value: number, range: [min: number, max: number, step?: number], doc: string, spec: Spec = {}): Control => ({
        ...spec,
        doc,
        name,
        owner,
        kind: 'number',
        value,
        min: range[0],
        max: range[1],
        step: range[2] ?? (range[1] - range[0]) / 100
    }),
    boolean: (name: string, value: boolean, doc: string, spec: Spec = {}): Control => ({
        ...spec,
        doc,
        name,
        owner,
        kind: 'boolean',
        value
    }),
    color: (name: string, value: string, doc: string, spec: Spec = {}): Control => ({
        ...spec,
        doc,
        name,
        owner,
        kind: 'color',
        value
    }),
    select: (name: string, value: string, options: readonly string[], doc: string, spec: Spec = {}): Control => ({ ...spec, doc, name, owner, kind: 'select', value, options }),
    text: (name: string, value: string, doc: string, spec: Spec = {}): Control => ({
        ...spec,
        doc,
        name,
        owner,
        kind: 'text',
        value
    })
});

/** What each control starts at. */
export const defaultsOf = (controls: readonly Control[] = []): Values => Object.fromEntries(controls.map((c) => [c.name, c.value]));

/** `#rgb`, `#rrggbb` or `rgb(a)(r, g, b)` as red, green and blue from 0 to 1. */
export const rgbOf = (colour: Value): [number, number, number] => {
    const text = String(colour).trim();
    const rgb = text.match(/^rgba?\(([^)]+)\)/);
    if (rgb) {
        const [r, g, b] = rgb[1].split(',').map((n) => Number(n.trim()) / 255);
        return [r || 0, g || 0, b || 0];
    }
    let hex = text.replace('#', '');
    if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
    const n = parseInt(hex.slice(0, 6), 16) || 0;
    return [(n >> 16) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255];
};

/** Red, green and blue from 0 to 1 as `#rrggbb`. */
export const hexOf = (rgb: readonly [number, number, number]) =>
    `#${rgb
        .map((v) =>
            Math.round(Math.min(1, Math.max(0, v)) * 255)
                .toString(16)
                .padStart(2, '0')
        )
        .join('')}`;

/** What of Storybook's `InputType` is used here (the engine may not import Storybook). */
type ArgType = {
    control?: { type: Control['kind'] | 'range'; min?: number; max?: number; step?: number };
    options?: readonly string[];
    description?: string;
    table: {
        category?: string;
        disable?: boolean;
        defaultValue?: { summary: string };
        type?: { summary: string };
    };
};

/** Storybook's `argTypes` for these controls, the class's and the showcase's apart. */
export const argTypesOf = (thing: string | undefined, controls: readonly Control[] = []) => {
    const types: Record<string, ArgType> = {};
    for (const c of controls) {
        const control: ArgType['control'] =
            c.kind === 'number' ? { type: 'range', min: c.min, max: c.max, step: c.step } : c.kind === 'select' ? { type: 'select' } : { type: c.kind };
        types[c.name] = {
            control,
            options: c.options,
            description:
                c.owner === 'class' ? `**On \`${c.of ?? thing ?? 'the class'}\`**${c.on ? ` (\`${c.on}\`)` : ''}. ${c.doc}` : `**Showcase only: not on the class.** ${c.doc}`,
            table: {
                category: c.owner === 'class' ? `On the class: ${c.of ?? thing ?? ''}` : 'Showcase only (not on the class)',
                defaultValue: { summary: String(c.value) },
                type: { summary: c.live ? `${c.kind}, live` : `${c.kind}, rebuilds the part` }
            }
        };
    }
    // the stage's own, and what only carries the part: out of the way
    for (const name of ['build', 'controls', 'pose', 'theme', 'href']) types[name] = { table: { disable: true } };
    for (const name of ['gameRig', 'whole', 'time']) types[name] = { table: { category: 'Showcase only (not on the class)' } };
    return types;
};
