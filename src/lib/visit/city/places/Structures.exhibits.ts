/** The five places' voxel structures, one at a time: scenery, each prop, each construct and landmark. */
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { voxelsExhibit } from '#lib/_storybook/stage/structures';
import { rng } from '#lib/engine/shared/rng';
import type { PlaceLayout } from './place-realm';
import { aboutLayout } from './about';
import { archiveLayout, LANDMARKS } from './archive';
import { signalLayout } from './contact';
import { CONSTRUCTS, foundryLayout } from './projects';
import { helixLayout } from './skills';

const SEED = 17;
/** The last two parts of a path: files of different folders share names. */
const name = (path: string) => path.split('/').filter(Boolean).slice(-2).join('/') || path;

/** A place: its scenery and each of its props (a memory, a vault, a pod, a beacon), alone. */
const place = (id: string, title: string, layout: PlaceLayout): Exhibit[] => [
    voxelsExhibit(`place-${id}-scenery`, `${title}: scenery`, () => layout.scenery, {
        scale: layout.scale
    }),
    ...layout.props.map((prop, i) =>
        voxelsExhibit(`place-${id}-prop-${i}`, `${title}: ${name(prop.path)}`, () => prop.voxels, {
            scale: layout.scale
        })
    )
];

export const placeStructures: readonly Exhibit[] = [
    ...place('about', 'About', aboutLayout(rng(SEED))),
    ...place('experience', 'Experience', archiveLayout(rng(SEED))),
    ...place('projects', 'Projects', foundryLayout(rng(SEED))),
    ...place('skills', 'Skills', helixLayout(rng(SEED))),
    ...place('contact', 'Contact', signalLayout(rng(SEED))),
    // what is forged in a project's bay, and what stands over each job's vault
    ...CONSTRUCTS.map(({ name: construct, build }) =>
        voxelsExhibit(`construct-${construct}`, `Construct: ${construct}`, () => build([0, 0, 0]), {
            scale: 3.5
        })
    ),
    ...LANDMARKS.map(({ name: landmark, tint, build }) =>
        voxelsExhibit(`landmark-${landmark}`, `Landmark: ${landmark}`, () => build(0, 0), {
            edge: tint
        })
    )
];
