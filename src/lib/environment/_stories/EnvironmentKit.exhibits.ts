/** What the environment stories share: how an object's cubes are laid and read back, and the control a side is. */
import { controlsFor, type Control, type Values } from '#lib/_storybook/stage/controls';
import type { ObjectShows } from '#lib/_storybook/stage/structures';
import { putter, type Put } from '#lib/engine/voxels/facade';
import { Blocks, type Block } from '#lib/engine/voxels/town';

export const own = controlsFor('class');
export const num = (v: Values, name: string) => Number(v[name]);
export const flag = (v: Values, name: string) => v[name] === true;
export const side = (v: Values) => (num(v, 'side') < 0 ? -1 : 1);

/** The cubes of an object laid by `lay` on a `Put` whose light swells with height. */
export const cubes = (lay: (put: Put, blocks: Blocks) => void): Block[] => {
    const blocks = new Blocks();
    lay(putter(blocks, 0.5, 12, 0), blocks);
    return blocks.out;
};

export const sideControl = (thing: string, doc: string): Control => own.select('side', '1', ['1', '-1'], doc, { on: `${thing} constructor { side }` });

export const shows = (thing: string, controls: readonly Control[]): ObjectShows => ({ thing, controls });
