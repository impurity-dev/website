/** What `simulations/viz` shows the rest of the app: rules and data. No screens, no 3D. */
export { sparkline } from './chart';
export { SimRunner } from './sim-runner';
export { along, comet, curve, progress, stillShown, strokeWire, wireKey, wireSet } from './wires';
export { LabSession } from './session';
export type { Incident, Shown } from './session';
export {
	blastRadius,
	describeMachine,
	flowOf,
	healthOf,
	isMachine,
	latestJourney,
	OBJECTIVE,
	runningOn,
	slowestJourney,
	stagesOf
} from './facts';
