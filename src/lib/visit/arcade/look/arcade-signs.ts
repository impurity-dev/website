/**
 * The arcade's signs, so that what there is to look at reads from across the room: a neon panel
 * over each place (`engine/effects/light/neon.ts`: words are panels, never voxel text), and STAFF ONLY on
 * the door. Where each hangs is in the room's measures; `signStates` carries them into the world.
 * Fiction about the arcade, never about the owner. Pure.
 */
import type { Rgb } from '#lib/content/locations';
import { NeonSign, type NeonSignProps, type NeonState } from '#lib/engine/effects/light/neon';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Frame } from '#lib/engine/voxels/town';
import { NeonPanel, at } from '#lib/environment';
import { AMBER, CYAN, PINK, VIOLET } from './arcade-theme';

export type RoomSign = NeonSignProps & {
    /** Where its middle hangs, in the room's measures. */
    at: Vec3Tuple;
    /** The way a viewer looks to read it (x across the room, z in): across and out follow. */
    toward: readonly [x: number, z: number];
    colour: Rgb;
    flicker: NeonState['flicker'];
};

const sign = (id: string, text: string, at: Vec3Tuple, toward: readonly [number, number], colour: Rgb, size = 1.3, flicker: NeonState['flicker'] = 0): RoomSign => ({
    id,
    text,
    vertical: false,
    size,
    at,
    toward,
    colour,
    flicker
});

export const SIGNS: readonly RoomSign[] = [
    sign('scores', 'HIGH SCORES', [-23.4, 12.5, 27], [-1, 0], AMBER, 1.5),
    sign('pinball', 'PINBALL', [23.4, 11.8, 16.5], [1, 0], PINK),
    sign('prizes', 'PRIZES', [16, 11, 0.6], [0, -1], VIOLET),
    sign('change', 'CHANGE', [-16, 11, 0.6], [0, -1], CYAN),
    sign('claw', 'GRAB.EXE', [16.4, 11.4, 28], [1, 0], VIOLET, 1.2),
    sign('photo', 'PHOTO', [10, 10.8, 49.4], [0, 1], PINK),
    sign('karts', 'GO KARTS', [0, 12.5, 55.4], [0, 1], CYAN, 1, 1),
    sign('staff', 'STAFF ONLY', [-16, 6.5, 55.1], [0, 1], AMBER, 1, 2)
];

/** The words to letter (the panel's own size, and what it reads). */
export const neonSigns = (): NeonSign[] => SIGNS.map(({ id, text, vertical, size }) => new NeonSign({ id, text, vertical, size }));

/** Every sign as it hangs in the world, lit: across is to the viewer's right, out away from them. */
export const signStates = (frame: Frame): NeonState[] => {
    const ground = ([x, z]: readonly [number, number]): [number, number] => [x * frame.x[0] + z * frame.z[0], x * frame.x[2] + z * frame.z[2]];
    return SIGNS.map((s) => {
        const panel = new NeonPanel({ id: s.id, text: s.text, vertical: s.vertical, size: s.size, colour: s.colour, flicker: s.flicker });
        panel.place(at(frame.at(s.at)));
        panel.face(ground([s.toward[1], -s.toward[0]]), ground(s.toward));
        return panel.state();
    });
};
