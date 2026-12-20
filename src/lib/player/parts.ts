import { CameraController, CameraRig, type CameraParts } from '#lib/player/camera/world';
import { ViewModel } from '#lib/player/body/world';
import { CharacterController } from '#lib/player/feet';
import { HeadLook } from '#lib/player/head';

/** The parts the player is made of that need a scene or the player itself: a test hands in fakes. */
export class PlayerParts implements CameraParts {
    rig = (props: ConstructorParameters<typeof CameraRig>[0]) => new CameraRig(props);

    viewModel = (props: ConstructorParameters<typeof ViewModel>[0]) => new ViewModel(props);

    feet = (props: ConstructorParameters<typeof CharacterController>[0]) => new CharacterController(props);

    cameraController = (props: ConstructorParameters<typeof CameraController>[0]) => new CameraController(props);

    head = (props: ConstructorParameters<typeof HeadLook>[0]) => new HeadLook(props);
}
