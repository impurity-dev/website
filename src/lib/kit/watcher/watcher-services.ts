/**
 * The five services that make up the cluster, one behind each gate. Like the drones they
 * can be killed from the prompt and come back on their own. Taking one down never closes
 * its gate: the game must not lock anything away.
 */
import { DESTINATIONS } from '#lib/content/locations';
import { Outages } from '#lib/kit/watcher/hunt/outages';
import { token } from '#lib/core/lifecycle/scope';

/** Seconds a killed service stays down before the cluster restarts it. */
export const RESTART_SECONDS = 20;

export const SERVICES: readonly string[] = DESTINATIONS.map((d) => d.id);

export const SERVICE_OUTAGES = token<Outages>('services');
