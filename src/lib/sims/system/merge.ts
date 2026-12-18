/**
 * What to do when two writes to the same thing did not know of each other (were concurrent).
 * There is no single answer: it depends on what the data means, so each kind of data here
 * says what it does, and what it costs.
 *
 * - `register`, last writer wins by hybrid logical clock. All copies agree, but **the
 *   concurrent write that loses is gone**. Right only for a reading that the next reading
 *   replaces anyway (a status, a heartbeat).
 * - `set`, an observed-remove set where an add wins over a concurrent remove. Nothing added
 *   is lost. For a cart, tags, a list of dependencies.
 * - `counter`, one increment total per writer, summed. No update is lost or counted twice.
 * - `document`, every concurrent version kept as a sibling with its version vector, until a
 *   write that has seen them all replaces them. Nothing is lost; someone must resolve it.
 *
 * Every `merge` is commutative, associative and idempotent, so copies that have seen the
 * same writes agree whatever order and however often they arrived.
 */
import { compareStamps, type Stamp } from './clock';

export type Vv = Record<string, number>;

/** `a` has seen everything `b` has. */
export const descends = (a: Vv, b: Vv) => Object.entries(b).every(([n, c]) => (a[n] ?? 0) >= c);
export const concurrent = (a: Vv, b: Vv) => !descends(a, b) && !descends(b, a);
export const join = (a: Vv, b: Vv): Vv => {
    const out = { ...a };
    for (const [n, c] of Object.entries(b)) out[n] = Math.max(out[n] ?? 0, c);
    return out;
};

export type Register = { kind: 'register'; value: string; stamp: Stamp };
export type SetValue = {
    kind: 'set';
    /** Each add has its own tag, so a remove only takes away the adds it saw. */
    adds: Record<string, string[]>;
    removed: string[];
};
export type Counter = { kind: 'counter'; up: Record<string, number>; down: Record<string, number> };
export type Sibling = { vv: Vv; value: string };
export type Document = { kind: 'document'; siblings: Sibling[] };
export type Datum = Register | SetValue | Counter | Document;
export type Kind = Datum['kind'];

/** Which kind of data a key holds: the part of the key before the colon. */
export const KINDS: Record<string, Kind> = {
    status: 'register',
    cart: 'set',
    count: 'counter',
    profile: 'document'
};
export const kindOf = (key: string): Kind => KINDS[key.split(':')[0]] ?? 'register';

const union = <T>(a: readonly T[], b: readonly T[]) => [...new Set([...a, ...b])];

export const emptyOf = (kind: Kind): Datum =>
    kind === 'register'
        ? { kind, value: '', stamp: { wall: 0, logical: 0, node: '' } }
        : kind === 'set'
          ? { kind, adds: {}, removed: [] }
          : kind === 'counter'
            ? { kind, up: {}, down: {} }
            : { kind, siblings: [] };

const maxByNode = (a: Record<string, number>, b: Record<string, number>) => {
    const out: Record<string, number> = {};
    for (const n of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[n] = Math.max(a[n] ?? 0, b[n] ?? 0);
    return out;
};

const sameVv = (a: Vv, b: Vv) => descends(a, b) && descends(b, a);

/** Combine two copies of one datum. */
export const merge = (a: Datum, b: Datum): Datum => {
    if (a.kind === 'register' && b.kind === 'register') {
        const order = compareStamps(a.stamp, b.stamp);
        // equal stamps can only be the same write
        return order >= 0 ? a : b;
    }
    if (a.kind === 'set' && b.kind === 'set') {
        const adds: Record<string, string[]> = {};
        for (const element of [...new Set([...Object.keys(a.adds), ...Object.keys(b.adds)])].sort()) adds[element] = union(a.adds[element] ?? [], b.adds[element] ?? []).sort();
        return { kind: 'set', adds, removed: union(a.removed, b.removed).sort() };
    }
    if (a.kind === 'counter' && b.kind === 'counter')
        return {
            kind: 'counter',
            up: maxByNode(a.up, b.up),
            down: maxByNode(a.down, b.down)
        };
    if (a.kind === 'document' && b.kind === 'document') {
        const all = [...a.siblings, ...b.siblings];
        const kept: Sibling[] = [];
        for (const s of all) {
            // dropped only if another has seen all of it and more
            if (all.some((o) => o !== s && descends(o.vv, s.vv) && !sameVv(o.vv, s.vv))) continue;
            if (kept.some((k) => sameVv(k.vv, s.vv) && k.value === s.value)) continue;
            kept.push(s);
        }
        kept.sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y)));
        return { kind: 'document', siblings: kept };
    }
    throw new Error(`cannot merge a ${a.kind} with a ${b.kind}`);
};

// ── reading ──────────────────────────────────────────────────────────────────

export const members = (set: SetValue): string[] =>
    Object.entries(set.adds)
        .filter(([, tags]) => tags.some((t) => !set.removed.includes(t)))
        .map(([element]) => element)
        .sort();

export const total = (c: Counter) => Object.values(c.up).reduce((n, v) => n + v, 0) - Object.values(c.down).reduce((n, v) => n + v, 0);

/** What a datum reads as, for comparing copies and for showing. */
export const read = (d: Datum): string => {
    if (d.kind === 'register') return d.value;
    if (d.kind === 'set') return members(d).join(',');
    if (d.kind === 'counter') return String(total(d));
    return d.siblings.map((s) => s.value).join(' | ');
};

/** The writes that can be made, which a store applies by merging their effect in. */
export type Write =
    | { kind: 'register'; value: string; stamp: Stamp }
    | { kind: 'add'; element: string; tag: string }
    | { kind: 'remove'; element: string; seen: string[] }
    | { kind: 'increment'; node: string; by: number }
    | { kind: 'document'; value: string; node: string; seen: Vv };

/** What a write adds to what is held: merging this in is applying the write. */
export const effect = (write: Write, held?: Datum): Datum => {
    switch (write.kind) {
        case 'register':
            return { kind: 'register', value: write.value, stamp: write.stamp };
        case 'add':
            return { kind: 'set', adds: { [write.element]: [write.tag] }, removed: [] };
        case 'remove':
            return { kind: 'set', adds: {}, removed: [...write.seen].sort() };
        case 'increment':
            return write.by >= 0 ? { kind: 'counter', up: { [write.node]: write.by }, down: {} } : { kind: 'counter', up: {}, down: { [write.node]: -write.by } };
        case 'document': {
            // the new version follows everything the writer had seen, and counts as one more by it
            const heldVv = held?.kind === 'document' ? held.siblings.reduce((v, s) => join(v, s.vv), {} as Vv) : {};
            const vv = {
                ...write.seen,
                [write.node]: Math.max(write.seen[write.node] ?? 0, heldVv[write.node] ?? 0) + 1
            };
            return { kind: 'document', siblings: [{ vv, value: write.value }] };
        }
    }
};

/**
 * Apply a write to what is held. A document write replaces exactly the versions the writer
 * had seen, and sits beside any it had not.
 */
export const apply = (held: Datum | undefined, write: Write): Datum => {
    const incoming = effect(write, held);
    if (!held) return incoming;
    if (write.kind === 'increment' && held.kind === 'counter') {
        // an increment is added to the writer's own total, never replacing it
        const side = write.by >= 0 ? 'up' : 'down';
        const mine = (held[side][write.node] ?? 0) + Math.abs(write.by);
        return { ...held, [side]: { ...held[side], [write.node]: mine } };
    }
    return merge(held, incoming);
};

/** The tags a reader saw for an element, which a later remove takes away. */
export const tagsOf = (set: SetValue, element: string) => set.adds[element] ?? [];

/** The version vector a reader has seen, to send back with its next write. */
export const seenBy = (d: Datum | undefined): Vv => (d?.kind === 'document' ? d.siblings.reduce((v, s) => join(v, s.vv), {} as Vv) : {});
