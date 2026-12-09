/** The address that follows the hack: `/` on the chooser, `/?hack=<app>[.<scene>]` inside. */
import type { AppStatus } from './director';
import type { Scene } from './scenes';

export const hackSearch = (app: AppStatus, scene: Scene | undefined): string =>
	app === 'chooser' ? '' : `?hack=${app === 'world' && scene ? `world.${scene}` : app}`;
