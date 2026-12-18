/** Where everything goes on the map: pure numbers, drawn by `Map.svelte`. */
import { LINKS, MACHINES, SERVICES, WALKS, WARDS, service, type LinkKind, type StateMachine, type Ward, type WardId, type Zone } from './topology';

export const VIEW = { width: 1000, height: 440 } as const;
const CELL = { x: 140, y: 140 };
const MARGIN = 20;
export const WARD_SIZE = { width: 124, height: 118 } as const;
const TITLE = 34;
const ROW = 24;

/** Horizontal place of a zone's dot inside a ward. */
const ZONE_X: Record<Zone, number> = { a: 24, b: 62, c: 100, w: 62 };

export type WardBox = Ward & { x: number; y: number; cx: number; cy: number };
export type Dot = { machine: StateMachine; x: number; y: number };
export type Row = { label: string; y: number; dots: Dot[] };
export type Way = { from: WardId; to: WardId; kind: LinkKind | 'walk'; blackoutOnly: boolean };

export const wardBox = (ward: Ward): WardBox => {
    const x = MARGIN + ward.at[0] * CELL.x;
    const y = MARGIN + ward.at[1] * CELL.y;
    return { ...ward, x, y, cx: x + WARD_SIZE.width / 2, cy: y + WARD_SIZE.height / 2 };
};

export const boxes = (): WardBox[] => WARDS.map(wardBox);

/** The rows inside a ward: one per service, or per shard of a service that has them. */
export const rowsIn = (ward: WardBox): Row[] => {
    const rows: Row[] = [];
    for (const s of SERVICES.filter((s) => s.ward === ward.id)) {
        for (let shard = 0; shard < (s.shards ?? 1); shard++) {
            const y = ward.y + TITLE + 8 + rows.length * ROW;
            const members = MACHINES.filter((m) => m.service === s.id && (s.shards ? m.shard === shard : true));
            rows.push({
                label: s.shards ? `${s.name} ${shard}` : s.name,
                y,
                dots: members.map((machine) => ({
                    machine,
                    x: ward.x + ZONE_X[machine.zone],
                    y: y + 14
                }))
            });
        }
    }
    return rows;
};

/** The ways between wards, for drawing: streets, canals and bridges; and the walks. */
export const ways = (): Way[] => {
    const seen = new Set<string>();
    const out: Way[] = [];
    for (const link of LINKS) {
        const [from, to] = [service(link.from).ward, service(link.to).ward];
        if (from === to) continue;
        const key = `${from}>${to}>${link.kind}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ from, to, kind: link.kind, blackoutOnly: to === 'west-bank' });
    }
    for (const walk of WALKS) {
        const [from, to] = walk.between;
        // a walk that a street already draws needs no second line
        if (out.some((w) => (w.from === from && w.to === to) || (w.from === to && w.to === from))) continue;
        out.push({ from, to, kind: 'walk', blackoutOnly: !!walk.blackoutOnly });
    }
    return out;
};
