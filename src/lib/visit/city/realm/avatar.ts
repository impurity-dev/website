/**
 * The visitor, in the city: the waypoint walker (`kit/waypoints`) on the city's mesh, whose
 * waypoints are its landmarks. Typing a name starts it off (`go`); it stops where it is when
 * told; it arrives when the way is done. Nothing here draws or reads the keyboard: the city
 * draws it and the shell tells it. To move where it can stand, change `nav.ts`.
 */
import { createTraveller } from '$lib/kit/waypoints';
import { findLandmark, landmark, LANDMARKS, mesh, SPEED } from './nav';

export type { Passage as Waypoint, Spot, Stance, Told } from '$lib/kit/waypoints';

export const createAvatar = (start = 'plaza:harbour') =>
	createTraveller({
		id: 'avatar',
		mesh: mesh(),
		start,
		speeds: SPEED,
		waypoint: landmark,
		find: (word) => (findLandmark(word) ?? LANDMARKS.find((l) => l.id === word))?.id,
		called: (id) => landmark(id).names[0]
	});

export type Avatar = ReturnType<typeof createAvatar>;
export const avatar = createAvatar();
