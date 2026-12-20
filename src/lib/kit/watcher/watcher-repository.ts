import { Repository } from '#lib/core/data/repository';

/** What of the Watcher outlasts a reload: how much signal is left, whether it is ghosted. */
export type WatcherSave = { integrity: number; ghost: boolean; since: number };

/** The Watcher's standing with the visitor, kept for the visit (a tab). */
export class WatcherRepository extends Repository {
    private static readonly KEY = 'site.watcher.standing';

    /** What was kept, as it was written, or none. The Watcher checks it against its own rules. */
    load = (): Partial<WatcherSave> | undefined => {
        const saved = this.readJson(WatcherRepository.KEY);
        return saved && typeof saved === 'object' ? (saved as Partial<WatcherSave>) : undefined;
    };

    save = (standing: WatcherSave) => this.writeJson(WatcherRepository.KEY, standing);
}
