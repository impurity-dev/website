/**
 * The street's signs as they are lit: each tone's tube, gone red as far as the change has
 * reached it, and which way it faces. Pure.
 */
import type { SignTone } from './street-signs';
import type { Rgb } from '#lib/content/locations';
import type { NeonState } from '#lib/engine/effects/light/neon';
import type { HungSign } from '#lib/engine/scene/realm';
import { NeonPanel, at, tune } from '#lib/environment';
import { STREET_FRAME } from '#lib/visit/street/layout';

/** Each tone as neon: the colour of the tube. Red is only ever the turn's. */
const TONES: Record<SignTone, Rgb> = {
    cyan: [0.27, 0.95, 1],
    magenta: [1, 0.31, 0.85],
    amber: [1, 0.71, 0.33],
    white: [0.85, 0.92, 1],
    blue: [0.36, 0.58, 1]
};
/** Looked up by what a hung sign says its tone is (the engine's word for it is text). */
const TONE_COLOURS: ReadonlyMap<string, Rgb> = new Map(Object.entries(TONES));
const FLICKERS = { 'now-and-then': 1, odd: 2 } as const;

/** A sign faces along the street unless turned by `heading`: with its car, or flat on a wall. */
export const neonState = (sign: HungSign, heading = 0): NeonState => {
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const [x, z] = [STREET_FRAME.x, STREET_FRAME.z];
    const panel = new NeonPanel({
        id: sign.id,
        text: sign.text,
        vertical: sign.vertical,
        size: sign.size,
        colour: TONE_COLOURS.get(sign.tone) ?? TONES.white,
        flicker: sign.flicker ? FLICKERS[sign.flicker] : 0
    });
    panel.place(at(sign.at));
    panel.face([x[0] * c + z[0] * s, x[2] * c + z[2] * s], [z[0] * c - x[0] * s, z[2] * c - x[2] * s]);
    tune(panel, 'wrong', sign.wrong ? 1 : 0);
    tune(panel, 'anger', sign.anger);
    tune(panel, 'lit', sign.lit ?? 1);
    return panel.state();
};
