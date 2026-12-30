/** The environment objects that are drawn by an effect, not made of cubes: a neon sign and a hologram. Each story's controls are the object's own props and channels. */
import { controlsFor, hexOf, rgbOf, type Control, type Values } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';
import { NeonBatch, NeonSign } from '#lib/engine/effects/light/neon';
import { HologramBatch } from '#lib/engine/effects/surface/hologram-batch';
import { HologramSheet, NeonPanel, at, tune } from '#lib/environment';

const own = controlsFor('class');
const num = (v: Values, name: string) => Number(v[name]);

const neonControls: readonly Control[] = [
    own.text('text', 'OPEN ALL NIGHT', 'What it says.', { on: 'NeonPanel constructor { text }' }),
    own.boolean('vertical', false, 'Read it top to bottom.', { on: 'NeonPanel constructor { vertical }' }),
    own.number('size', 1.4, [0.4, 3, 0.1], 'The height of one character.', { on: 'NeonPanel constructor { size }' }),
    own.select('flicker', '1', ['0', '1', '2'], '0 steady, 1 catches now and then, 2 keeps its own time.', { on: 'NeonPanel constructor { flicker }' }),
    own.color('angry', hexOf([1, 0.07, 0.13]), 'What the tube goes to as `anger` rises.', { on: 'NeonPanel constructor { angry }' }),
    own.color('sick', hexOf([0.78, 1, 0.69]), 'What the tube goes to, part of the way, when it is `wrong`.', { on: 'NeonPanel constructor { sick }' }),
    own.color('colour', hexOf([1, 0.2, 0.45]), 'The colour of its tube while calm.', { on: 'NeonPanel.tint(colour)', live: true }),
    own.number('lit', 1, [0, 1, 0.05], 'The channel `lit`: 0 dark to 1 lit.', { on: "tune(panel, 'lit', value)", live: true }),
    own.number('anger', 0, [0, 1, 0.05], 'The channel `anger`: 0 calm to 1 wholly angry.', { on: "tune(panel, 'anger', value)", live: true }),
    own.number('wrong', 0, [0, 1, 0.05], 'The channel `wrong`: 0 right to 1 lit a little sick.', { on: "tune(panel, 'wrong', value)", live: true })
];

const neon = onPlinth(
    'environment-neon',
    'Environment: a neon panel',
    ({ scene, shaders }, v) => {
        const panel = new NeonPanel({
            id: 'panel',
            text: String(v.text),
            vertical: v.vertical === true,
            size: num(v, 'size'),
            colour: rgbOf(v.colour),
            flicker: Number(v.flicker) as 0 | 1 | 2,
            angry: rgbOf(v.angry),
            sick: rgbOf(v.sick)
        });
        panel.place(at([0, 4, 0]));
        panel.face([1, 0], [0, 1]);
        const signs = new NeonBatch({
            scene,
            shaders,
            name: 'exhibit-environment-neon',
            signs: [new NeonSign(panel.sign)],
            font: { family: 'Noto Sans JP Signs', url: '/fonts/noto-sans-jp-subset.woff2' }
        });
        signs.setActive(true);
        return {
            update: (dt) => {
                panel.tint(rgbOf(v.colour));
                for (const name of ['lit', 'anger', 'wrong']) tune(panel, name, num(v, name));
                signs.show([panel.state()]);
                signs.update(dt);
            },
            setActive: signs.setActive,
            dispose: signs.dispose
        };
    },
    undefined,
    { thing: 'NeonPanel', controls: neonControls }
);

const hologramControls: readonly Control[] = [
    own.number('wide', 3, [0.5, 8, 0.25], 'How wide it is.', { on: 'HologramSheet constructor { wide }' }),
    own.number('high', 4, [0.5, 8, 0.25], 'How high it is.', { on: 'HologramSheet constructor { high }' }),
    own.number('turn', 0, [-180, 180, 5], 'Which way it looks, as a turn about the vertical in degrees: 0 looks back at the viewer.', {
        on: 'HologramSheet constructor { facing }'
    }),
    own.color('tint', hexOf([0.3, 0.8, 1]), 'Its colour.', { on: 'HologramSheet constructor { tint }, HologramSheet.tint(colour)' })
];

const hologram = onPlinth(
    'environment-hologram',
    'Environment: a hologram sheet',
    ({ scene, shaders }, v) => {
        const turn = (num(v, 'turn') * Math.PI) / 180;
        const sheet = new HologramSheet({ facing: [Math.sin(turn), -Math.cos(turn)], wide: num(v, 'wide'), high: num(v, 'high'), tint: rgbOf(v.tint) });
        sheet.place(at([0, 3, 0]));
        const field = new HologramBatch({ scene, shaders, name: 'exhibit-environment-hologram', holograms: [sheet.hologram()] });
        // lit through: how it comes on is the renderer's, not the sheet's
        field.power(() => 99);
        return {
            update: field.update,
            setActive: field.setActive,
            dispose: field.dispose
        };
    },
    undefined,
    { thing: 'HologramSheet', controls: hologramControls }
);

export const environmentExhibits: readonly Exhibit[] = [neon, hologram];
