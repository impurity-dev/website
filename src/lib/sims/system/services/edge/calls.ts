import { Registry } from '#lib/core/lifecycle/registry';

/** Questions asked and not yet answered, each with the time after which it is given up. */
export class Calls<T> {
    private readonly open = new Registry<{ what: T; due: number }>({ what: 'call' });

    add = (id: string, what: T, due: number) => void this.open.put(id, { what, due });
    has = (id: string) => this.open.has(id);
    get = (id: string) => this.open.find(id)?.what;
    /** The answer came: take it off the list. */
    take = (id: string): T | undefined => {
        const call = this.open.find(id);
        this.open.delete(id);
        return call?.what;
    };
    /** Whatever has run out of time by `now`, taken off the list. */
    expired = (now: number): [string, T][] => {
        const out: [string, T][] = [];
        for (const [id, call] of this.open) {
            if (call.due <= now) {
                out.push([id, call.what]);
                this.open.delete(id);
            }
        }
        return out;
    };
    get size() {
        return this.open.size;
    }
    clear = () => this.open.clear();
}
