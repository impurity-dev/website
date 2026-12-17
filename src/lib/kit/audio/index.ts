/** What `audio` shows the rest of the app: rules and data. No screens, no 3D. */
export { DEFAULT_VOLUME, SoundEngine, sound } from './engine';
export { soundMood } from './mood';
export type { Effect } from './synth';
export { riseBearing } from './rise';
export { departCues, rideCues, type RideMoments } from './train';
export { warpCues, type Cue, type Direction, type Moments } from './warp';
export { STEPS_PER_BAR, stepEvents, type Arrangement } from './groove';
export {
	EERIE_LINE,
	JUKEBOX,
	MORSE_LOOP,
	SAMPLE_RATE,
	stepAfter,
	stepOf,
	trackEvents,
	type Track
} from './jukebox';
export { morseUnits, readMorse } from './morse';
export { placeSource, tuneNote, type Room, type RoomSource } from './room';
export { BEDS, LOCALE_BEDS, type BedId, type LocaleBedId } from './beds';
export { MACHINES, MACHINE_CEILING, type MachineId, type BedSpec } from './machines';
export { DRIFT, EFFECT_FAMILY, familyParts, SIGNATURE, type Family } from './family';
