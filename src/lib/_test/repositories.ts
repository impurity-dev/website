import { MemoryStore } from '#lib/core/data/storage';
import { AudioRepository } from '#lib/kit/audio';
import { InventoryRepository } from '#lib/kit/rewards';
import { ThemeRepository } from '#lib/kit/shell';
import { WatcherRepository } from '#lib/kit/watcher';

/** Repositories over a store of their own in memory: each test, and each story, keeps its own. */
export const audioRepository = () => new AudioRepository({ storage: new MemoryStore() });
export const inventoryRepository = () => new InventoryRepository({ storage: new MemoryStore() });
export const themeRepository = () => new ThemeRepository({ storage: new MemoryStore() });
export const watcherRepository = () => new WatcherRepository({ storage: new MemoryStore() });
