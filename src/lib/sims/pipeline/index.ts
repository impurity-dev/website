/** What `sims/pipeline` shows the rest of the app: rules and data. No screens, no 3D. */
export { ENTITIES } from './graph';
export { REGIONS, SLOTS, type Region } from './model';
export { INVARIANTS, type Invariant } from './safety';
export { SCENARIOS } from './scenarios';
export { PipelineSession } from './session';
export { consumersOf, NODES, regionOf, TUNING } from './system';
export { describeNode, latestTrace, slowestTrace, traceStages } from './view';
