/**
 * Which of the Watcher's drones are in the air. Shared by the shell (`ps`, `kill`) and the
 * world that flies them, so a process killed at the prompt is a machine falling outside.
 */
import { Outages } from '#lib/kit/watcher/hunt/outages';
import { token } from '#lib/core/lifecycle/scope';

export const DRONE_COUNT = 4;

/** Seconds a killed drone stays down before the system restarts it. */
export const DOWN_SECONDS = 25;

export class DroneFleet extends Outages {
    constructor() {
        super({ count: DRONE_COUNT, seconds: DOWN_SECONDS });
    }
}

export const FLEET = token<DroneFleet>('fleet');
