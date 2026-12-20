/** What `audio` shows the rest of the app: rules and data. No screens, no 3D. */
export { AudioEngine, SOUND } from './engine';
export { AudioRepository, DEFAULT_VOLUME, type SoundSettings } from './audio-repository';
export { soundMood } from '#lib/kit/audio/mixer/mood';
export type { Effect } from '#lib/kit/audio/synth/synth';
export { riseBearing } from '#lib/kit/audio/synth/rise';
export { departCues, rideCues, type RideMoments } from '#lib/kit/audio/synth/train-sound';
export { warpCues, type Cue, type Direction, type Moments } from '#lib/kit/audio/synth/warp';
export { STEPS_PER_BAR, stepEvents, type Arrangement } from '#lib/kit/audio/synth/groove';
export { EERIE_LINE, JUKEBOX, MORSE_LOOP, SAMPLE_RATE, stepAfter, stepOf, trackEvents, type Track } from '#lib/kit/audio/beds/jukebox';
export { morseUnits, readMorse } from '#lib/kit/audio/synth/morse';
export { placeSource, tuneNote, type Room, type RoomSource } from '#lib/kit/audio/mixer/audio-room';
export { BEDS, type BedId, type LocaleBedId } from '#lib/kit/audio/beds/beds';
export { MACHINES, MACHINE_CEILING, type StateMachineId, type BedSpec } from '#lib/kit/audio/beds/machines';
export { DRIFT, EFFECT_FAMILY, familyParts, SIGNATURE, type Family } from '#lib/kit/audio/mixer/family';
