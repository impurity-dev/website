/** What `arcade` shows the rest of the app: rules and data. No screens, no 3D. */
export { ARCADE } from './place';
export { ROUTES as ARCADE_ROUTES } from './walkways';
export type { ArcadeEvents } from './messages';
export { HIDDEN, hiddenIn, type Hidden } from './hidden';
export { TELLS, TELL_DEFS, type Tell } from './tells';
export {
	SPOTS as ARCADE_SPOTS,
	THINGS as ARCADE_THINGS,
	STANDS as ARCADE_STANDS,
	type Spot as ArcadeSpot
} from './room';
export {
	ArcadeFloor,
	QUORUM_PHRASE,
	QUORUM_SECONDS,
	type Offered,
	type Taught,
	type Vote
} from './floor';
export { LESSONS, LESSON_IDS, type LessonId } from './lessons';
export { type Floor as ArcadeState, granted } from './acts';
export { TICKET_FACTS, ticketLine } from './facts';
export {
	arcadeRoom,
	deedSounds,
	ATTRACT,
	RACE_TUNE,
	RACING_TRACK,
	type Cue as ArcadeCue
} from './sounds';
