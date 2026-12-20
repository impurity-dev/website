/** Cells are whole numbers up to this far from 0, either way: the two pack into one safe integer. */
const REACH = 2 ** 25;
const SPAN = 2 * REACH;

/** What lives in cells of a plane, found by two whole numbers: no string is built to look one up. */
export class CellGrid<T> {
    private readonly cells = new Map<number, T>();

    private static key(x: number, z: number): number {
        if (!Number.isInteger(x) || !Number.isInteger(z) || Math.abs(x) >= REACH || Math.abs(z) >= REACH)
            throw new Error(`cell (${x}, ${z}) is not a whole number within ${REACH}`);
        return (x + REACH) * SPAN + (z + REACH);
    }

    get(x: number, z: number): T | undefined {
        return this.cells.get(CellGrid.key(x, z));
    }

    has(x: number, z: number): boolean {
        return this.cells.has(CellGrid.key(x, z));
    }

    set(x: number, z: number, value: T): T {
        this.cells.set(CellGrid.key(x, z), value);
        return value;
    }

    /** What the cell holds, made and put there first if it is empty. */
    ensure(x: number, z: number, make: () => T): T {
        const key = CellGrid.key(x, z);
        if (!this.cells.has(key)) this.cells.set(key, make());
        return this.cells.get(key) as T;
    }

    delete(x: number, z: number): boolean {
        return this.cells.delete(CellGrid.key(x, z));
    }

    clear(): void {
        this.cells.clear();
    }

    get size(): number {
        return this.cells.size;
    }

    values(): IterableIterator<T> {
        return this.cells.values();
    }

    /** Every cell as `[x, z, value]`, in the order they were first set. */
    *entries(): IterableIterator<[number, number, T]> {
        for (const [key, value] of this.cells) {
            const x = Math.floor(key / SPAN) - REACH;
            yield [x, key - (x + REACH) * SPAN - REACH, value];
        }
    }
}

/** Cells of a space are whole numbers up to this far from 0, either way. */
const REACH3 = 2 ** 16;
const SPAN3 = 2 * REACH3;

/** `CellGrid` in three dimensions: what lives in the cells of a space, found by three whole numbers. */
export class CellGrid3<T> {
    private readonly cells = new Map<number, T>();

    private static key(x: number, y: number, z: number): number {
        for (const v of [x, y, z]) if (!Number.isInteger(v) || Math.abs(v) >= REACH3) throw new Error(`cell (${x}, ${y}, ${z}) is not a whole number within ${REACH3}`);
        return ((x + REACH3) * SPAN3 + (y + REACH3)) * SPAN3 + (z + REACH3);
    }

    get(x: number, y: number, z: number): T | undefined {
        return this.cells.get(CellGrid3.key(x, y, z));
    }

    has(x: number, y: number, z: number): boolean {
        return this.cells.has(CellGrid3.key(x, y, z));
    }

    set(x: number, y: number, z: number, value: T): T {
        this.cells.set(CellGrid3.key(x, y, z), value);
        return value;
    }

    /** What the cell holds, made and put there first if it is empty. */
    ensure(x: number, y: number, z: number, make: () => T): T {
        const key = CellGrid3.key(x, y, z);
        if (!this.cells.has(key)) this.cells.set(key, make());
        return this.cells.get(key) as T;
    }

    get size(): number {
        return this.cells.size;
    }

    values(): IterableIterator<T> {
        return this.cells.values();
    }
}
