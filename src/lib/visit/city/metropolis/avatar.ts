/**
 * The visitor, in the city: the waypoint walker (`kit/waypoints`) on the city's mesh, whose
 * waypoints are its landmarks. Typing a name starts it off (`go`); it stops where it is when
 * told; it arrives when the way is done. Nothing here draws or reads the keyboard: the city
 * draws it and the shell tells it. To move where it can stand, change `nav.ts`.
 */
import { NavAgent } from '#lib/kit/waypoints';
import { findLandmark, landmark, LANDMARKS, mesh, SPEED } from './nav';
import { token } from '#lib/core/scope';

export const createAvatar = (start = 'plaza:harbour') =>
    // eslint-disable-next-line no-restricted-syntax -- a create/serve function or static create makes the instance it returns
    new NavAgent({
        ground: {
            id: 'avatar',
            navMesh: mesh(),
            start,
            speeds: SPEED,
            waypoint: landmark,
            find: (word) => (findLandmark(word) ?? LANDMARKS.find((l) => l.id === word))?.id,
            called: (id) => landmark(id).names[0]
        }
    });

export type Avatar = NavAgent;
export const AVATAR = token<Avatar>('avatar');
