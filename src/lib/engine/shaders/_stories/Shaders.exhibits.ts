/**
 * Shaders that belong to no one class: the sky every story has behind it, and ones in `SHADERS`
 * that no code uses yet, made the plainest way their own source allows so they can still be
 * looked at. If one fails to compile its story says so.
 */
import { addToScene, createBox, createGround, createShaderMaterial, removeFromScene, setShaderFloat, type Mesh, type ShaderMaterial } from '@babylonjs/lite';
import { Disc } from '#lib/engine/effects/surface/disc';
import { Batch, type BatchProps } from '#lib/engine/instancing/batch';
import { controlsFor, type Control } from '#lib/_storybook/stage/controls';
import { onPlinth, type Exhibit } from '#lib/_storybook/stage/plinth';

const classOf = controlsFor('class');
const showcase = controlsFor('showcase');

const gridControls: readonly Control[] = [
    classOf.number('time', 0, [0, 60], 'The shader’s `time` uniform, in seconds.', {
        on: 'the grid shader’s time',
        live: true
    }),
    showcase.boolean('run', true, 'Let time run on its own; off, the time above is yours.', {
        live: true
    }),
    showcase.number('size', 40, [10, 120], 'How wide the ground it is drawn on is (not the shader’s).', {}),
    showcase.number('subdivisions', 50, [1, 200, 1], 'How finely that ground is cut (not the shader’s).', {})
];

const grid = onPlinth(
    'shader-grid',
    'grid (unused)',
    ({ scene, shaders }, v) => {
        const mesh: Mesh = createGround(scene.surface.engine, {
            width: Number(v.size),
            height: Number(v.size),
            subdivisions: Number(v.subdivisions)
        });
        mesh.pickable = false;
        const material: ShaderMaterial = createShaderMaterial({
            name: 'exhibit-grid',
            ...shaders.get('grid'),
            attributes: ['position', 'uv'],
            uniforms: [{ name: 'time', type: 'f32' }]
        });
        mesh.material = material;
        addToScene(scene, mesh);
        let time = 0;
        return {
            update: (dt) => setShaderFloat(material, 'time', v.run ? (time += dt) : Number(v.time)),
            dispose: () => removeFromScene(scene, mesh)
        };
    },
    undefined,
    { thing: 'grid shader', controls: gridControls }
);

const boltControls: readonly Control[] = [
    classOf.number('intensity', 1, [0, 1], 'The shader’s `intensity` uniform: how bright the bolt is.', {
        on: 'the bolt shader’s intensity',
        live: true
    }),
    showcase.boolean('flash', true, 'Flash and fade over and over; off, the intensity above is yours.', {
        live: true
    }),
    showcase.number('every', 3, [0.5, 10], 'With flash: seconds a flash takes to fade.', {
        live: true
    }),
    showcase.number('thickness', 0.5, [0.1, 3], 'How thick the cube it is drawn on is.', {}),
    showcase.number('length', 10, [2, 40], 'How long the cube it is drawn on is.', {})
];

/** The one cube the bolt shader is drawn on. */
class BoltBatch extends Batch<Disc> {
    constructor(props: BatchProps<Disc>) {
        super(props);
    }

    update = () => this.sync();
}

const bolt = onPlinth(
    'shader-bolt',
    'bolt (unused)',
    ({ scene, shaders }, v) => {
        const mesh: Mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.pickable = false;
        const material: ShaderMaterial = createShaderMaterial({
            name: 'exhibit-bolt',
            ...shaders.get('bolt'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'intensity', type: 'f32' }]
        });
        mesh.material = material;
        // one long thin cube, standing
        const bolt = new BoltBatch({ scene, mesh, items: [new Disc({ at: [0, Number(v.length) / 2, 0], width: Number(v.thickness), thick: Number(v.length) })] });
        let time = 0;
        return {
            // it flashes and fades, over and over
            update: (dt) => setShaderFloat(material, 'intensity', v.flash ? Math.max(0, 1 - ((time += dt) % Number(v.every)) / Number(v.every)) : Number(v.intensity)),
            dispose: bolt.dispose
        };
    },
    undefined,
    { thing: 'bolt shader', controls: boltControls }
);

/** The sky is drawn by the rendering manager behind every stage: an empty plinth is the sky alone. */
const sky = onPlinth('shader-sky', 'Sky', () => []);

export const shaderExhibits: readonly Exhibit[] = [sky, grid, bolt];
