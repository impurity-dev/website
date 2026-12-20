/* eslint-disable no-restricted-syntax -- a factory: it makes the parts others ask for */
import { CameraRig } from '#lib/player/camera/world';
import type { CameraParts } from '#lib/player/camera/world';
import { ViewModel } from '#lib/player/body/world';

/** The parts the player is made of that need a scene: a test hands in fakes. */
export class PlayerParts implements CameraParts {
    rig = (props: ConstructorParameters<typeof CameraRig>[0]) => new CameraRig(props);

    viewModel = (props: ConstructorParameters<typeof ViewModel>[0]) => new ViewModel(props);
}
