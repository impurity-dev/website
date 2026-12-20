import { Repository } from '#lib/core/data/repository';

/** What the visitor holds and has read, kept for the visit (a tab). */
export class InventoryRepository extends Repository {
    private static readonly HELD = 'site.inventory.held';
    private static readonly READ = 'site.inventory.read';

    private list = (key: string): string[] => {
        const saved = this.readJson(key, []);
        return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === 'string') : [];
    };

    held = (): string[] => this.list(InventoryRepository.HELD);
    saveHeld = (ids: readonly string[]) => this.writeJson(InventoryRepository.HELD, ids);

    read = (): string[] => this.list(InventoryRepository.READ);
    saveRead = (paths: readonly string[]) => this.writeJson(InventoryRepository.READ, paths);
}
