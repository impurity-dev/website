import { DisposableManager } from './disposable';
import type { Listens } from '#lib/core/messaging/channels';
import type { CommandBus } from '#lib/core/messaging/command-bus';
import type { CommandSender } from '#lib/core/messaging/sender';
import type { CommandHandler, Replies } from '#lib/core/messaging/command-bus';

type Disposable = { dispose(): void };

/**
 * A part that owns what it makes. `own(part)` registers the part where it is made and gives it
 * back; `listen` and `handle` do the same for a bus subscription. `dispose` lets everything go
 * in the order registered, once.
 *
 * Decorators (`@onEvent`, `@owned`) were dropped: Vite 8's transformer (oxc) leaves standard
 * decorator syntax as it is, so neither `vitest` nor the browser can read it (plan 03 spike).
 */
export class Lifecycle {
    // eslint-disable-next-line no-restricted-syntax -- Lifecycle is the one owner of teardown
    private readonly owned = new DisposableManager();
    private readonly ownedParts = new Set<Disposable>();
    private done = false;

    /** Register `part` for release with this one, and return it. A part already owned is added once. */
    protected own = <T extends Disposable>(part: T): T => {
        if (!this.ownedParts.has(part)) {
            this.ownedParts.add(part);
            this.owned.add(part);
        }
        return part;
    };

    /** Run `release` when this is disposed (a timer, a subscription, a scene addition). */
    protected ownSubscriber = (release: () => void) => this.owned.addSubscriber(release);

    /** Hear an event until disposed. The payload type follows from the name; the log names the class that hears it. */
    protected listen = <T extends Record<string, unknown>, K extends keyof T>(bus: Listens<T>, name: K, handler: (payload: T[K]) => void) =>
        this.ownSubscriber(bus.on(name, handler, this.constructor.name));

    /** Take on a command until disposed (the bus refuses a second handler). */
    protected handle = <T extends Record<string, unknown>, R extends Replies<T>, K extends keyof T>(
        bus: CommandBus<T, R> | CommandSender<T, R>,
        name: K,
        handler: CommandHandler<T[K], K extends keyof R ? R[K] : void>
    ) => this.ownSubscriber(bus.handle(name, handler, this.constructor.name));

    /** Let go of everything owned, once. A subclass with more to do in `dispose` calls this inside it. */
    protected disposeOwned = () => {
        if (this.done) return;
        this.done = true;
        this.owned.dispose();
        this.ownedParts.clear();
    };

    dispose = () => this.disposeOwned();
}
