/** What `simulations/viz` shows the rest of the app: rules and data. No screens, no 3D. */
export { sparkline } from '#lib/resume/viz/platform/chart';
export { SimRunner } from '#lib/resume/viz/pipeline/sim-runner';
export { along, comet, curve, progress, stillShown, strokeWire, wireKey, wireSet } from '#lib/resume/viz/platform/wires';
export { LabSession } from '#lib/resume/viz/platform/platform-session';
export type { Incident, Shown } from '#lib/resume/viz/platform/platform-session';
export { blastRadius, describeMachine, flowOf, healthOf, isMachine, latestJourney, OBJECTIVE, runningOn, slowestJourney, stagesOf } from '#lib/resume/viz/platform/platform-facts';
