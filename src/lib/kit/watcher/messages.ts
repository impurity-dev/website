import type { None } from '#lib/core/messaging/channels';
import type { Ambush, Answer, ScriptedPhase, WatcherEvent } from './watcher';

export type WatcherEvents = {
    'watcher.acted': { what: WatcherEvent };
    /** One of the cluster's services was killed from the prompt. */
    'service.killed': { index: number };
    /** How near the nearest drone is to the viewer, in tenths (0 none .. 10 beside them). */
    'drones.near': { level: number };
    /** Something startled the viewer's nerves (the first walk's man): the identity panel flickers its warnings and the pulse spikes, as hard as `level` (1 to 3). */
    'watcher.startled': { level: number };
};

export type WatcherCommands = {
    /** A trip is starting: does it intercept it? */
    'watcher.travel': None;
    'watcher.arrive': None;
    /** Something on the way has seen the visitor. */
    'watcher.ambush': Ambush;
    /** Something typed during a challenge. */
    'watcher.answer': { text: string };
    'watcher.ghost': { on: boolean };
    'watcher.provoke': None;
    /** Send it away. */
    'watcher.dismiss': None;
    /** Have it act a part for a scene. */
    'watcher.script': { phase: ScriptedPhase };
    /** Cost the visitor some signal, but never below `floor`. */
    'watcher.scare': { damage: number; floor: number };
    /** After a trace: full signal and a safe spell. */
    'watcher.restore': None;
};

export type WatcherReplies = {
    'watcher.travel': { intercepted: boolean };
    'watcher.ambush': { started: boolean };
    'watcher.answer': { verdict: Answer | undefined };
};
