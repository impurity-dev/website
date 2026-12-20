/**
 * Where the city's camera is: the visitor's own eyes. What the city shows round them is read
 * from `CityView`, the state the realm and its parts share about where the eyes are.
 */
import { isSectionId } from '#lib/content/locations';
import { level } from '#lib/engine/cameras/head';
import type { Pose } from '#lib/engine/cameras/director';
import { defaultEntry, defaultExit } from '#lib/engine/scene/realm';
import { lerp3 } from '#lib/engine/voxels/shapes';
import type { Vec3Tuple } from '#lib/engine/math/math';
import type { Aim } from '#lib/kit/shell';
import type { WardId } from '#lib/sims/topology';
import type { Avatar } from './avatar';
import { EYE_HEIGHT, landmark } from '#lib/visit/city/metropolis/nav/nav';
import { nearestWard, placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { DOORS, doorMouth } from '#lib/visit/city/metropolis/nav/portals';

/** How closely the camera follows the visitor going, and how slowly it settles when it stops (seconds). */
const FOLLOW = 0.28;
const SETTLE = 0.8;
/** Further than anyone goes in a frame: they have been moved, and the view cuts to the new place. */
const MOVED = 20;
export const moved = (from: Vec3Tuple, to: Vec3Tuple) => Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) > MOVED;

/** What the city's parts share about where the eyes are and what they reach for. */
export class CityView {
    /** The ward asked for with `look` (the west region is only ever looked at). */
    looking: WardId | undefined;
    /** The ward the visitor is nearest to. */
    nearWard: WardId = 'harbour';
    /** What the terminal or the mouse reaches for. */
    aimed: Aim | undefined;
    pose: Pose = { position: [0, 0, 0], target: [0, 0, 1] };

    /** The ward the camera is at. */
    get here(): WardId {
        return this.looking ?? this.nearWard;
    }
}

export type CityRigProps = { body: Avatar; view: CityView };

export class CityRig {
    constructor(private readonly props: CityRigProps) {}

    /**
     * Where the camera wants to be: the visitor's own eyes. Walking, they look ahead; standing at a
     * landmark, toward what it is for, without craning; and a ward asked for with `look` is turned to.
     */
    wanted = (): Pose => {
        const { body, view } = this.props;
        const bob = body.state === 'walking' ? Math.sin(body.phase * 2) * 0.28 * Math.min(1, body.pace) : 0;
        const eye: Vec3Tuple = [body.at[0], body.at[1] + EYE_HEIGHT + bob, body.at[2]];
        const node = body.node ? landmark(body.node) : undefined;
        if (view.looking) {
            const [x, , z] = placeOf(view.looking).centre;
            return level(eye, [x, 40, z]);
        }
        if (body.state === 'idle' && node) return level(eye, node.look);
        // on the move: ahead, and a little up, since the city is above you
        const [fx, fz] = [Math.sin(body.heading), Math.cos(body.heading)];
        return { position: eye, target: [eye[0] + fx * 60, eye[1] + 3, eye[2] + fz * 60] };
    };

    /** The visitor goes where it was told, and the camera follows. */
    follow = (dt: number) => {
        const { body, view } = this.props;
        body.step(dt);
        view.nearWard = nearestWard(body.at);
        // the eyes go with the feet; the way's target (what they look at) eases
        const wanted = this.wanted();
        const k = moved(view.pose.position, wanted.position) ? 1 : 1 - Math.exp(-dt / (body.state === 'idle' ? SETTLE : FOLLOW));
        view.pose = {
            position: wanted.position,
            target: lerp3(view.pose.target, wanted.target, k)
        };
    };

    /** The eyes are the camera: there is no drift to add to them. */
    rig = (t: number): Pose => {
        void t;
        return this.props.view.pose;
    };

    entry = (from: string): Pose => {
        void from;
        return defaultEntry(this.wanted());
    };

    /**
     * Toward a place, the way out is through its door: the camera is carried through the mouth
     * and on. Anywhere else, the usual lunge.
     */
    exit = (to: string, current: Pose): Pose => {
        const door = isSectionId(to) && DOORS.includes(to) ? doorMouth(to) : undefined;
        if (!door) return defaultExit(current);
        const [x, y, z] = door;
        return { position: [x + 6, y, z], target: [x + 90, y + 4, z] };
    };
}
