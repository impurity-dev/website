/**
 * The train on the elevated line: a Japanese commuter train, two cars of silver with a lit band,
 * four doors a side, long benches, straps and poles inside, and a screen over each door. It is
 * the train you arrive on (`rideAt`: in past the calm city, through the tunnel, braking into the
 * station), it leaves once you are down on the street (`departAt`), and after that it comes by
 * now and then (`trainAt`, 40 to 60 seconds apart). Its cubes are built once, centred on the
 * street; the shader carries them along the line. Pure.
 */
import { Blocks, Material, type MaterialId } from '$lib/engine/voxels/town';
import type { Vec3Tuple } from '$lib/engine/shared/math';
import { FINE, FLOOR, HALF, LINE, RAIL } from './layout';

/**
 * Its measures: cars, how long, wide and high (a person's eyes stand well inside), where its
 * doors are along each car, how fast it goes by, and how long between one and the next.
 */
export const TRAIN = {
	cars: 2,
	car: 48,
	gap: 1.5,
	half: 5.25,
	high: 13.5,
	doors: [6, 18, 30, 42],
	door: 3.75,
	speed: 48,
	every: [40, 60],
	first: 14
} as const;

/** The train's length, end to end. */
export const TRAIN_LENGTH = TRAIN.cars * TRAIN.car + (TRAIN.cars - 1) * TRAIN.gap;

/** Its floor, and the top of it (what feet stand on inside). */
export const TRAIN_FLOOR = RAIL.y + 1.5;
export const TRAIN_DECK = TRAIN_FLOOR + FINE;

/** The side of the platform: the near side, toward the street's shut end. */
const PLATFORM_SIDE = RAIL.s - TRAIN.half;

/** Where along it (from its middle) each door is: car by car, front (`-u`) first. */
export const DOORS: readonly number[] = Array.from({ length: TRAIN.cars }, (_, c) =>
	TRAIN.doors.map((d) => -TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap) + d)
).flat();

/** The door you stand by on the way in: the front car's last, which stops over the street. */
export const YOUR_DOOR = DOORS[TRAIN.doors.length - 1];

/** How far it is carried from where it was built when it stands at the station: your door over the street. */
export const STOP = -YOUR_DOOR;

/**
 * The ride in: where it starts (far out across the country), how fast it comes (really fast),
 * and how far it brakes (through the tunnel, stopping at the platform as it comes out).
 */
export const RIDE = { from: LINE.start - 30, pace: 70, brake: 110 } as const;

const RIDE_CRUISE = (RIDE.from - STOP - RIDE.brake) / RIDE.pace;
/** How long the ride takes, from the start of the visit's train to standing at the platform. */
export const RIDE_SECONDS = RIDE_CRUISE + (2 * RIDE.brake) / RIDE.pace;

/** Where the train is `t` seconds into the ride in, as how far it is carried along the line. */
export const rideAt = (t: number): number => {
	if (t <= RIDE_CRUISE) return RIDE.from - RIDE.pace * Math.max(0, t);
	const into = Math.min(t - RIDE_CRUISE, (2 * RIDE.brake) / RIDE.pace);
	return (
		RIDE.from -
		RIDE.pace * RIDE_CRUISE -
		(RIDE.pace * into - (RIDE.pace ** 2 * into ** 2) / (4 * RIDE.brake))
	);
};

/** The doors close behind you, then it pulls out: how long the doors take, and how it gathers pace. */
export const DEPART = { doors: 1.2, pull: 3 } as const;

/** Where it is `t` seconds after you have left it, or nothing once it is gone into the tunnel. */
export const departAt = (t: number): number | undefined => {
	const going = Math.max(0, t - DEPART.doors);
	const at = STOP - (DEPART.pull * going * going) / 2;
	return at < -(LINE.behind + TRAIN_LENGTH) ? undefined : at;
};

/** How far either side it is carried past the street on a pass: out into the tunnels. */
const TRAIN_REACH = LINE.behind;

/**
 * Where the train is `t` seconds after it last left, as how far it is carried along the line, or
 * nothing between trains. Each pass is seeded by its number, so it is the same for the same moment.
 */
export const trainAt = (t: number): number | undefined => {
	const span = 2 * (TRAIN_REACH + TRAIN_LENGTH / 2);
	const crossing = span / TRAIN.speed;
	let start = TRAIN.first;
	for (let n = 0; start <= t; n++) {
		if (t < start + crossing) {
			const way = n % 2 ? -1 : 1;
			return way * ((t - start) * TRAIN.speed - span / 2);
		}
		const h = Math.sin(n * 91.7 + 3.1) * 43758.5;
		start += crossing + TRAIN.every[0] + (h - Math.floor(h)) * (TRAIN.every[1] - TRAIN.every[0]);
	}
	return undefined;
};

/** Where you stand inside on the way in, by your door, as the train stands at the station (feet, `[u, y, s]`). */
export const CARRIAGE: Vec3Tuple = [YOUR_DOOR + STOP + 2.5, TRAIN_DECK + 0.35, RAIL.s - 1.5];

/** The train, built centred over the street; the shader carries it along the line. */
export const train = (blocks: Blocks) => {
	const seed = 0.43;
	const put = (u: number, y: number, s: number, m: MaterialId, size = FINE) =>
		blocks.add(u, y, s, size, m, seed, 0.5);
	const [s0, s1] = [RAIL.s - TRAIN.half, RAIL.s + TRAIN.half];
	const [y0, y1] = [TRAIN_FLOOR, TRAIN_FLOOR + TRAIN.high];
	const top = y1 - FINE / 2;
	const inDoor = (u: number) => DOORS.some((d) => Math.abs(u - d) < TRAIN.door / 2);
	// a window: a band at eye height, between the piers, and the upper half of each door
	const windowAt = (u: number, y: number, u0: number) =>
		y > y0 + 4.5 && y < y0 + 9.75 && (inDoor(u) || (u - u0) % 6 > 1.5);
	for (let c = 0; c < TRAIN.cars; c++) {
		const u0 = -TRAIN_LENGTH / 2 + c * (TRAIN.car + TRAIN.gap);
		const u1 = u0 + TRAIN.car;
		for (let u = u0 + FINE / 2; u < u1; u += FINE) {
			// the sides: silver, a lit band under the windows, the windows open, the doors their own
			for (let y = y0 + FINE / 2; y < y1; y += FINE)
				for (const s of [s0 + FINE / 2, s1 - FINE / 2]) {
					if (windowAt(u, y, u0)) {
						// a door's window has a frame round it; elsewhere glass is open air
						if (
							inDoor(u) &&
							Math.abs(
								Math.abs(u - DOORS.find((d) => Math.abs(u - d) < TRAIN.door / 2)!) - TRAIN.door / 2
							) < FINE
						)
							put(u, y, s, Material.TrainDoor);
						continue;
					}
					const band = Math.abs(y - (y0 + 3.4)) < FINE / 2;
					const door = inDoor(u) && y < y0 + 10.5;
					put(u, y, s, door ? Material.TrainDoor : band ? Material.TrainLit : Material.Train);
				}
			// the floor and the roof, a strip of light down the middle of the ceiling
			for (let s = s0 + FINE * 1.5; s < s1 - FINE; s += FINE) {
				put(u, y0 + FINE / 2, s, Material.Train);
				put(u, top, s, Material.Train);
			}
			put(u, top - FINE, RAIL.s, Material.TrainLit);
			// benches along both walls between the doors, and the straps over them
			if (!inDoor(u) && u - u0 > 2.25 && u1 - u > 2.25)
				for (const [s, inward] of [
					[s0 + FINE * 1.5, 1],
					[s1 - FINE * 1.5, -1]
				] as const) {
					put(u, y0 + FINE * 1.5, s, Material.TrainSeat);
					put(u, y0 + FINE * 1.5, s + inward * FINE, Material.TrainSeat);
					put(u, y0 + FINE * 2.5, s, Material.TrainSeat);
					const rail = s + inward * FINE * 2;
					put(u, top - FINE * 2, rail, Material.TrainTrim, FINE / 2);
					if (Math.round((u - u0) / FINE) % 2 === 0) {
						put(u, top - FINE * 3, rail, Material.TrainTrim, FINE / 2);
						put(u, top - FINE * 4, rail, Material.TrainTrim, FINE / 2);
					}
				}
		}
		// the ends: closed, but for the way through, a door a person goes through (the front and back too); lamps either side
		for (const u of [u0 + FINE / 2, u1 - FINE / 2])
			for (let y = y0 + FINE / 2; y < y1; y += FINE)
				for (let s = s0 + FINE * 1.5; s < s1 - FINE; s += FINE) {
					const way = Math.abs(s - RAIL.s) < 1.5 && y < y0 + 10.5;
					const lamp =
						(c === 0 && u === u0 + FINE / 2) || (c === TRAIN.cars - 1 && u === u1 - FINE / 2);
					if (way) continue;
					put(
						u,
						y,
						s,
						lamp && y > y0 + 6 && y < y0 + 7.5 && Math.abs(s - RAIL.s) > 2.5
							? Material.TrainLit
							: Material.Train
					);
				}
		// a screen over each door, inside, and a pole beside it
		for (const d of TRAIN.doors) {
			const u = u0 + d;
			for (const s of [s0 + FINE * 1.5, s1 - FINE * 1.5]) {
				put(u - FINE / 2, y0 + 11.25, s, Material.TrainLit);
				put(u + FINE / 2, y0 + 11.25, s, Material.TrainLit);
				for (let y = y0 + FINE * 1.5; y < top - FINE; y += FINE)
					put(
						u + TRAIN.door / 2 + FINE,
						y,
						s + (s < RAIL.s ? FINE : -FINE),
						Material.TrainTrim,
						FINE / 2
					);
			}
		}
	}
};

/** The tunnel's lamps: how far apart along it (`station.ts` lays one every twelve fine cubes), how far a lamp's light reaches, and the share that stutter. */
export const LAMPS = { every: 12 * FINE, reach: 2.6, dying: 0.3 } as const;

/**
 * How lit you are riding in at `offset` (where the train is carried to), `time` seconds in:
 * none outside the tunnel; inside it dark, but for a flash as each lamp goes by the windows, and
 * the odd one stuttering, as a dying tube does.
 */
export const tunnelLightAt = (offset: number, time: number): number | undefined => {
	const u = CARRIAGE[0] + (offset - STOP);
	if (u < HALF || u > LINE.tunnel) return undefined;
	const lamp = Math.round(u / LAMPS.every);
	const near = Math.abs(u - lamp * LAMPS.every);
	const h = Math.sin(lamp * 127.1) * 43758.5;
	const dying = h - Math.floor(h) < LAMPS.dying;
	const stutter = dying && Math.sin(time * 47 + lamp) > 0 ? 0.15 : 1;
	return Math.max(0, 1 - near / LAMPS.reach) * stutter;
};

/** Where the door you leave by is, at the station: on the platform's side. */
export const DOORWAY: Vec3Tuple = [YOUR_DOOR + STOP, TRAIN_DECK + 0.35, PLATFORM_SIDE];

/**
 * The wreck in the chase (TUTORIAL 16.2, leg 4): the train comes out of the wall behind the
 * station toward the open arches, brakes, and stops with its front car over them as the
 * viaduct there gives way; the front car comes off its rail and drops nose first to the ground,
 * hanging from the second at the tunnel's mouth. Its doors burst open, and you run up it.
 * `offset`: where it stops; `pivot`: the front car's back end along the line (`u`), which it
 * hangs from; `angle`: how far it comes down (its nose then on the ground); the seconds it
 * takes to come in, and to fall.
 */
const WRECK_OFFSET = -25.25;
export const WRECK = {
	offset: WRECK_OFFSET,
	from: WRECK_OFFSET + 70,
	pivot: -TRAIN_LENGTH / 2 + TRAIN.car + WRECK_OFFSET,
	angle: Math.asin((TRAIN_FLOOR - FLOOR) / TRAIN.car),
	arrive: 1.4,
	fall: 1.3
} as const;

/** Seconds into the wreck that it is down, nose on the ground. */
export const WRECKED = WRECK.arrive + WRECK.fall;

/** The wreck `t` seconds in: how far it is carried along the line, and how far its front car has come down (radians). */
export const wreckAt = (t: number): { offset: number; angle: number } => {
	const coming = Math.min(1, Math.max(0, t / WRECK.arrive));
	// braking hard: fast, then slower, then stopped
	const offset = WRECK.from + (WRECK.offset - WRECK.from) * (1 - (1 - coming) ** 2);
	// it falls: slow to tip, faster as it goes, then down
	const falling = Math.min(1, Math.max(0, (t - WRECK.arrive) / WRECK.fall));
	return { offset, angle: WRECK.angle * falling * falling };
};

/** The beats the wreck lies there through: from leg 4 of the chase to going over the edge. */
const WRECKED_BEATS = ['chase4', 'chase5', 'cliff', 'fall', 'through'];

/** What the train is doing: bringing you in, standing at the station, pulling out, coming by now and then, or wrecked in the chase. */
export type Run = 'riding' | 'standing' | 'departing' | 'running' | 'wrecking';

/** Seconds the doors take to slide open or shut. */
const DOORS_MOVE = 0.8;

/**
 * The train through the opening, beat by beat: in on `ride`, at the platform with its doors open
 * on `platform`, away once you have left it, and after that by the timetable. Pure.
 */
export class TrainRun {
	run: Run = 'running';
	/** Seconds into what it is doing. */
	clock = 0;
	/** How far open its doors are, 0 to 1. */
	doors = 0;

	beat = (beat: string | undefined) => {
		if (beat && WRECKED_BEATS.includes(beat)) {
			// it comes off at leg 4; a world that hears of it later finds it down already
			if (this.run !== 'wrecking')
				[this.run, this.clock] = ['wrecking', beat === 'chase4' ? 0 : 100];
			return;
		}
		// past the wreck (a fresh visit, or the opening over): it runs again
		if (this.run === 'wrecking') [this.run, this.clock] = ['running', 0];
		if (beat === 'ride') {
			if (this.run !== 'riding') [this.run, this.clock] = ['riding', 0];
		} else if (beat === 'platform') {
			this.run = 'standing';
		} else if (this.run === 'standing') {
			[this.run, this.clock] = ['departing', 0];
		} else if (this.run === 'riding') {
			// skipped off the ride: it is simply gone, and comes by again later
			[this.run, this.clock] = ['running', 0];
		}
	};

	step = (dt: number) => {
		this.clock += dt;
		if (this.run === 'departing' && departAt(this.clock) === undefined)
			[this.run, this.clock] = ['running', 0];
		// open at the platform; burst open once the wreck is down
		const open =
			this.run === 'standing' || (this.run === 'wrecking' && this.clock > WRECKED) ? 1 : 0;
		this.doors +=
			Math.sign(open - this.doors) * Math.min(Math.abs(open - this.doors), dt / DOORS_MOVE);
	};

	/** How far along the line it is carried, or nothing (between trains). */
	get offset(): number | undefined {
		if (this.run === 'riding') return rideAt(this.clock);
		if (this.run === 'standing') return STOP;
		if (this.run === 'departing') return departAt(this.clock);
		if (this.run === 'wrecking') return wreckAt(this.clock).offset;
		return trainAt(this.clock);
	}

	/** How far its front car has come down (radians; 0 but in the wreck). */
	get tilt(): number {
		return this.run === 'wrecking' ? wreckAt(this.clock).angle : 0;
	}
}
