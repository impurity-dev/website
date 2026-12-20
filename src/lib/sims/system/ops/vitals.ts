/**
 * What the city's machines are doing that a visitor can be shown: a hot key at a cache, the
 * log's partitions backing up, the control plane's term and leases, and who has just taken the
 * lead. Only watching: nothing here changes what the machines do. Each sign is a number or a
 * flag that is false while the condition is not real, and the 3D city reads it every frame.
 */
import { Registry } from '#lib/core/lifecycle/registry';
import { Tally } from '#lib/core/data/tally';
import { PARTITIONS } from '#lib/sims/system/consensus/partition';
import { Cache } from '#lib/sims/system/services/data/cache';
import { Control } from '#lib/sims/system/services/fleet/control';
import { EventLog } from '#lib/sims/system/services/data/log';
import type { City } from '#lib/sims/system/city';

/** Reads lately, at least, before a key's share means anything. */
const MIN_READS = 12;
/** A key's share of reads that starts to be hot, and the share that is all the way hot. */
const HOT_FROM = 0.4;
const HOT_FULL = 0.8;
/** Records a partition is behind by (its slowest reader) that count as stuck, and as flowing. */
export const STUCK = 8;
/** How long a new leader's flash lasts, in ms. */
const FLASH = 2500;

export type PartitionVital = {
    /** Records of the partition not yet applied by its slowest store. */
    depth: number;
    stuck: boolean;
};

export type VitalsProps = {
    city: City;
};

export class Vitals {
    private readonly led = new Registry<boolean>({ what: 'machine' });
    private readonly since = new Tally();
    private termSeen = 0;
    private termAt = -Infinity;
    private watching = false;

    private readonly city: City;

    constructor(props: VitalsProps) {
        const { city } = props;
        this.city = city;
    }

    /** How hot the hottest key at a cache is, 0 (the usual spread) to 1 (nearly every read). */
    hotKey = (machine: string): number => {
        const cache = this.city.world.actor<Cache>(machine);
        if (!(cache instanceof Cache) || !this.city.world.isUp(machine)) return 0;
        const { share, total } = cache.hottest(this.city.now);
        if (total < MIN_READS) return 0;
        return Math.min(1, Math.max(0, (share - HOT_FROM) / (HOT_FULL - HOT_FROM)));
    };

    /** The log's partitions: how far behind the slowest of each store is, and whether it is stuck. */
    partitions = (): PartitionVital[] => {
        const { city } = this;
        const logs = city
            .of('log')
            .filter((id) => city.world.isUp(id))
            .map((id) => city.world.actor<EventLog>(id)!);
        const stores = [...city.of('graph'), ...city.of('search'), ...city.of('batch')].filter((id) => city.world.isUp(id));
        return Array.from({ length: PARTITIONS }, (_, p) => {
            const end = Math.max(0, ...logs.map((l) => l.partitions[p].length));
            const behind = stores.map((id) => end - (city.derived(id)?.next.get(p) ?? 0));
            const depth = Math.max(0, ...behind);
            return { depth, stuck: depth >= STUCK };
        });
    };

    /** Records set aside as dead letters since the city began. */
    deadLetters = () => this.city.env.metrics.deadLettered;

    /** The control plane's term (0 until it has a leader) and the highest lease epoch it has granted. */
    control = (): { term: number; epoch: number; led: boolean } => {
        const view = this.city.controlView();
        if (!view) return { term: 0, epoch: 0, led: false };
        const epoch = Math.max(0, ...[...view.leases.values()].map((l) => l.epoch));
        return { term: view.group.node.term, epoch, led: !!this.city.controlLeader() };
    };

    /** Note who leads now, and the term: call once a frame. */
    watch = () => {
        const { now } = this.city;
        for (const id of this.city.world.machines) {
            const actor = this.city.world.actor<EventLog | Control>(id);
            const leads = !!actor && 'group' in actor && this.city.world.isUp(id) && actor.group.leading;
            if (leads && !this.led.find(id) && this.watching) this.since.set(id, now);
            this.led.put(id, leads);
        }
        const { term } = this.control();
        if (term > this.termSeen && this.watching) this.termAt = now;
        if (term) this.termSeen = term;
        this.watching = true;
    };

    /** 1 as a machine takes the lead, fading to 0; 0 if it has led a while or not at all. */
    crowned = (machine: string): number => {
        const at = this.since.find(machine);
        if (at === undefined || !this.led.find(machine)) return 0;
        return Math.max(0, 1 - (this.city.now - at) / FLASH);
    };

    /** 1 as the control plane's term goes up, fading to 0. */
    newTerm = (): number => Math.max(0, 1 - (this.city.now - this.termAt) / FLASH);
}
