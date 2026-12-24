/** What `watcher` shows the rest of the app: rules and data. No screens, no 3D. */
export { eyeMood } from '#lib/kit/watcher/body/eye-mood';
export { DOWN_SECONDS, DroneFleet, FLEET } from '#lib/kit/watcher/body/drone-fleet';
export { huntLevel } from '#lib/kit/watcher/hunt/hunt-level';
export { Outages } from '#lib/kit/watcher/hunt/outages';
export { CHALLENGES, RULES, shouldIntercept } from '#lib/kit/watcher/hunt/rules';
export { RESTART_SECONDS, SERVICES, SERVICE_OUTAGES } from './watcher-services';
export { WATCHER } from './store';
export { hudStatus } from './ui/status';
export { Watcher, type WatcherEvent, type WatcherSnapshot } from './watcher';
export { WatcherRepository } from './watcher-repository';
export type { WatcherCommands, WatcherEvents, WatcherReplies } from './messages';
export { serveWatcher } from './serve';
export type { Ambush, Answer, Encounter, ScriptedPhase } from './watcher';
export { jeer, JEERS, SAYS, WATCHER_NAME, whisper, WHISPERS } from '#lib/kit/watcher/body/voice';
