/** Draws one moment of the city onto a canvas, for each of the two views. */
import { MACHINES, type ServiceId } from '#lib/sims/topology';
import { Pump, type AppName, type City } from '#lib/sims/system';
import { BRIDGE, PIPELINE, PLATFORM, type Layout } from './platform-layout';
import type { LabSession, Shown } from './platform-session';
import { along, comet, curve, progress, strokeWire, wireKey } from './wires';

export const COLOURS = {
    ground: '#070a08',
    text: '#dbe7df',
    dim: '#6f8a7a',
    green: '#4af2a1',
    amber: '#ffb454',
    red: '#ff5f6d',
    cyan: '#5ccfe6',
    violet: '#c39bff',
    lime: '#d6e86b',
    pink: '#ff8fb1'
} as const;

/** The colour of each service's box (the four never drawn here are dim). */
const KIND_COLOURS: Record<ServiceId, string> = {
    registry: COLOURS.dim,
    gateway: COLOURS.dim,
    platform: COLOURS.dim,
    cache: COLOURS.dim,
    ledger: COLOURS.cyan,
    log: COLOURS.green,
    consumers: COLOURS.violet,
    batch: COLOURS.violet,
    relay: COLOURS.lime,
    mirror: COLOURS.lime,
    graph: COLOURS.pink,
    search: COLOURS.pink,
    control: COLOURS.amber,
    ingress: COLOURS.cyan
};

export const APP_COLOURS: Record<AppName, string> = {
    web: COLOURS.green,
    api: COLOURS.cyan,
    jobs: COLOURS.violet
};

/** What each kind of traffic looks like; the legend under the picture uses the same. */
export const PIPELINE_TRAFFIC = [
    { label: 'outbox to log', colour: COLOURS.cyan },
    { label: 'log read by consumers', colour: COLOURS.violet },
    { label: 'apply to stores', colour: COLOURS.pink },
    { label: 'ship to the other region', colour: COLOURS.lime },
    { label: 'lost', colour: COLOURS.red }
] as const;

export const PLATFORM_TRAFFIC = [
    { label: 'user requests', colour: COLOURS.green },
    { label: 'heartbeats and orders', colour: COLOURS.amber },
    { label: 'control plane consensus', colour: '#7f978b' },
    { label: 'refused or lost', colour: COLOURS.red }
] as const;

const serviceOf = new Map(MACHINES.map((m) => [m.id, m.service]));

type Look = { colour: string; size: number };

const bulk = (n: number) => Math.min(6.5, 3.2 + n * 0.35);

export const pipelineLook = ({ type, n, from, to }: Shown): Look | undefined => {
    const mirrored = serviceOf.get(from) === 'mirror' || serviceOf.get(to) === 'mirror';
    switch (type) {
        case 'produce':
            return { colour: COLOURS.cyan, size: 3.4 };
        case 'records':
            return n
                ? {
                      colour: serviceOf.get(to) === 'relay' ? COLOURS.lime : COLOURS.violet,
                      size: bulk(n)
                  }
                : undefined;
        case 'apply':
            return n ? { colour: COLOURS.pink, size: bulk(n) } : undefined;
        case 'ship':
            return n || mirrored ? { colour: COLOURS.lime, size: bulk(n) } : undefined;
        default:
            return undefined;
    }
};

export const platformLook = ({ type }: Shown): Look | undefined =>
    type === 'beat'
        ? { colour: COLOURS.amber, size: 2.4 }
        : type === 'orders'
          ? { colour: COLOURS.amber, size: 3 }
          : type === 'raft'
            ? { colour: '#7f978b', size: 2.2 }
            : undefined;

const font = (g: CanvasRenderingContext2D, size: number, weight = 400) => (g.font = `${weight} ${size}px 'JetBrains Mono', monospace`);

type Frame = { g: CanvasRenderingContext2D; width: number; height: number; small: boolean };

const placeOf = (layout: Layout, width: number, height: number) => (id: string) => {
    const p = layout.places.get(id)!;
    return { x: p.x * width, y: p.y * height, w: p.w * width, h: p.h * height };
};

/** Every connection is drawn dim, and the ones carrying something right now brighter. */
const drawWires = (frame: Frame, layout: Layout, city: City, busy: ReadonlySet<string>, at: ReturnType<typeof placeOf>) => {
    const { g } = frame;
    const { network } = city.world;
    for (const [key, wire] of layout.wires) {
        const open = network.reachable(wire.a, wire.b) && city.world.isUp(wire.a) && city.world.isUp(wire.b);
        g.globalAlpha = busy.has(key) ? 0.42 : 0.08;
        g.strokeStyle = open ? COLOURS.green : COLOURS.red;
        g.setLineDash(open ? [] : [3, 5]);
        strokeWire(g, curve(at(wire.a), at(wire.b), wire.bow));
    }
    g.setLineDash([]);
};

const drawFlights = (frame: Frame, layout: Layout, now: number, at: ReturnType<typeof placeOf>, flights: readonly { shown: Shown; look: Look }[]) => {
    const { g } = frame;
    for (const { shown, look } of flights) {
        const t = progress(shown, now);
        // the lost ones die half way
        if (shown.lost && t > 0.55) continue;
        g.globalAlpha = 0.95;
        g.fillStyle = shown.lost ? COLOURS.red : look.colour;
        if (shown.lost && t > 0.38) {
            const here = along(layout.wires, at, shown.from, shown.to, t);
            if (!here) continue;
            font(g, 12, 700);
            g.textAlign = 'center';
            g.fillText('×', here.x, here.y + 4);
        } else comet(g, layout.wires, at, shown.from, shown.to, t, look.size + 0.8);
    }
};

const box = (frame: Frame, x: number, y: number, w: number, h: number, colour: string, up: boolean, slow: boolean, chosen: boolean) => {
    const { g } = frame;
    g.globalAlpha = 1;
    g.fillStyle = COLOURS.ground;
    g.fillRect(x - w, y - h, w * 2, h * 2);
    g.strokeStyle = colour;
    g.lineWidth = 1.4;
    if (slow) g.setLineDash([4, 3]);
    g.shadowColor = colour;
    g.shadowBlur = up ? 7 : 0;
    g.strokeRect(x - w, y - h, w * 2, h * 2);
    g.shadowBlur = 0;
    g.setLineDash([]);
    if (chosen) {
        g.strokeStyle = '#fff';
        g.lineWidth = 1;
        g.strokeRect(x - w - 3, y - h - 3, w * 2 + 6, h * 2 + 6);
    }
    g.lineWidth = 1;
};

/** The short name a box can hold: the zone, or the whole of it when there is room. */
const label = (id: string, w: number, small: boolean) => {
    const [name, tail] = id.split('-');
    return w > 34 && !small ? id : small ? tail : `${name.slice(0, 3)}-${tail}`;
};

const carrying = (flights: readonly Shown[], look: (s: Shown) => Look | undefined, now: number) =>
    flights.flatMap((shown) => {
        const l = look(shown);
        return l && progress(shown, now) <= 1 ? [{ shown, look: l }] : [];
    });

export const drawPipeline = (g: CanvasRenderingContext2D, session: LabSession, width: number, height: number, selected: string | undefined) => {
    const { city } = session;
    const frame: Frame = { g, width, height, small: width < 620 };
    const { small } = frame;
    const at = placeOf(PIPELINE, width, height);
    g.clearRect(0, 0, width, height);
    g.lineWidth = 1;

    // the two regions, and the bridge between them
    const regions = [
        { name: 'EAST', top: 2, bottom: height * BRIDGE - 6 },
        { name: 'WEST', top: height * BRIDGE + 6, bottom: height - 2 }
    ];
    for (const { name, top, bottom } of regions) {
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(92, 207, 230, 0.025)';
        g.fillRect(2, top, width - 4, bottom - top);
        g.strokeStyle = 'rgba(92, 207, 230, 0.14)';
        g.strokeRect(2.5, top + 0.5, width - 5, bottom - top - 1);
        font(g, small ? 8 : 10, 700);
        g.fillStyle = COLOURS.dim;
        g.textAlign = 'left';
        g.fillText(`REGION ${name}`, 8, name === 'EAST' ? 14 : bottom - 7);
    }
    const cut = city.world.network.bridgeCut;
    g.strokeStyle = g.fillStyle = cut ? COLOURS.red : COLOURS.lime;
    g.globalAlpha = cut ? 1 : 0.5;
    g.setLineDash(cut ? [3, 6] : [10, 6]);
    g.beginPath();
    g.moveTo(0, height * BRIDGE);
    g.lineTo(width, height * BRIDGE);
    g.stroke();
    g.setLineDash([]);
    font(g, small ? 8 : 10, 700);
    g.textAlign = 'right';
    g.fillText(cut ? '✂ BRIDGE CUT: THE EAST KEEPS WRITING' : `the bridge · ${90 + city.world.network.wideDelay}ms`, width - 8, height * BRIDGE - 5);

    // column headings
    g.globalAlpha = 1;
    g.fillStyle = COLOURS.dim;
    font(g, small ? 7 : 9, 700);
    g.textAlign = 'center';
    for (const [text, x] of [
        ['ledger', 0.125],
        ['event log', 0.34],
        ['consumers', 0.52],
        ['graph', 0.68],
        ['search', 0.84]
    ] as const)
        g.fillText(text, x * width, height * 0.035);

    const flights = carrying(session.flights, pipelineLook, city.now);
    drawWires(frame, PIPELINE, city, new Set(flights.map(({ shown }) => wireKey(shown.from, shown.to))), at);
    drawFlights(frame, PIPELINE, city.now, at, flights);

    for (const id of PIPELINE.places.names()) {
        const { x, y, w, h } = at(id);
        const kind = serviceOf.get(id)!;
        const up = city.world.isUp(id);
        const slow = city.world.network.status.get(id)?.slow === true;
        let colour = KIND_COLOURS[kind];
        let detail = '';
        let alarm = false;
        const group = city.groupOf(id);
        const lead = !!group?.leading && up;
        if (kind === 'ledger') detail = lead ? '★' : '';
        else if (kind === 'log') detail = lead ? '★ leader' : 'follower';
        else if (kind === 'consumers' || kind === 'batch') {
            const actor = city.world.actor<Pump>(id);
            const holds = actor instanceof Pump ? actor.holds(city.now) : [];
            detail = holds.length ? holds.map((p) => `P${p}`).join(' ') : kind === 'batch' ? 'nightly' : 'idle';
        }
        if (kind === 'graph' || kind === 'search' || kind === 'mirror' || kind === 'batch') {
            const lag = city.lag(id);
            if (kind !== 'batch') detail = lag ? `behind ${lag}` : 'caught up';
            alarm = lag > 14;
        }
        if (kind === 'relay') detail = city.world.network.bridgeCut ? 'cut off' : '';
        if (alarm) colour = COLOURS.amber;
        if (!up) colour = COLOURS.red;
        box(frame, x, y, w, h, colour, up, slow, id === selected);
        g.textAlign = 'center';
        font(g, small ? 7 : 9, 700);
        g.fillStyle = up ? COLOURS.text : COLOURS.red;
        g.fillText(label(id, w * 2, small), x, y - (detail && h > 12 ? 2 : -3));
        if (h > 12) {
            font(g, small ? 6.5 : 8);
            g.fillStyle = colour;
            g.fillText(!up ? 'down' : slow ? `${detail} · slow` : detail, x, y + h - 4);
        }
    }
    const dead = city.deadLetters;
    if (dead) {
        g.fillStyle = COLOURS.amber;
        font(g, small ? 8 : 10, 700);
        g.textAlign = 'left';
        g.fillText(`dead letters ${dead}`, 8, height * BRIDGE - 5);
    }
};

export const drawPlatform = (g: CanvasRenderingContext2D, session: LabSession, width: number, height: number, selected: string | undefined) => {
    const { city } = session;
    const frame: Frame = { g, width, height, small: width < 620 };
    const { small } = frame;
    const at = placeOf(PLATFORM, width, height);
    g.clearRect(0, 0, width, height);
    g.lineWidth = 1;

    g.globalAlpha = 1;
    g.fillStyle = COLOURS.dim;
    font(g, small ? 7 : 9, 700);
    g.textAlign = 'center';
    g.fillText('control plane: agrees on what is wanted, and carries it out', width * 0.5, height * 0.035);
    g.textAlign = 'left';
    g.fillText('edge', width * 0.04, height * 0.035);
    g.fillText('workers: where the apps run', width * 0.04, height * 0.5);

    const flights = carrying(session.flights, platformLook, city.now);
    const busy = new Set(flights.map(({ shown }) => wireKey(shown.from, shown.to)));
    // requests from the edge to the instances that answer them
    const edge = [...PLATFORM.places.names()].find((id) => id.startsWith('ingress') && city.world.isUp(id));
    const traffic = edge
        ? city.serving.shown.map((s) => ({
              shown: {
                  from: edge,
                  to: s.to,
                  sent: s.at,
                  arrives: s.at + 260,
                  lost: !s.ok,
                  type: 'req' as const,
                  n: 0
              } satisfies Shown,
              look: { colour: COLOURS.green, size: 3.2 }
          }))
        : [];
    for (const { shown } of traffic) busy.add(wireKey(shown.from, shown.to));
    drawWires(frame, PLATFORM, city, busy, at);
    drawFlights(frame, PLATFORM, city.now, at, [...flights, ...traffic]);

    const fleet = city.fleet;
    for (const id of PLATFORM.places.names()) {
        const { x, y, w, h } = at(id);
        const kind = serviceOf.get(id)!;
        const up = city.world.isUp(id);
        const slow = city.world.network.status.get(id)?.slow === true;
        let colour = KIND_COLOURS[kind];
        const cordoned = city.isCordoned(id);
        const state = city.controlView()?.orchestrator.nodes.get(id);
        if (state && !state.ready && up) colour = COLOURS.amber;
        if (cordoned) colour = COLOURS.dim;
        if (!up) colour = COLOURS.red;
        box(frame, x, y, w, h, colour, up, slow, id === selected);
        g.textAlign = 'center';
        font(g, small ? 7 : 10, 700);
        g.fillStyle = up ? COLOURS.text : COLOURS.red;
        g.fillText(label(id, w * 2, small), x, y - h + (small ? 10 : 14));
        font(g, small ? 6.5 : 9);
        g.fillStyle = colour;
        if (kind === 'control') {
            const group = city.groupOf(id);
            g.fillText(!up ? 'down' : group?.leading ? '★ leader' : 'follower', x, y + h - 6);
        } else if (kind === 'ingress') {
            g.fillText(!up ? 'down' : cordoned ? 'cordoned' : '', x, y + h - 4);
        } else {
            const draining = state?.draining;
            const text = !up ? 'down' : state && !state.ready ? 'NotReady' : draining ? 'draining' : cordoned ? 'cordoned' : slow ? 'slow' : `cpu ${fleet?.cpuUsed(id) ?? 0}`;
            g.fillText(text, x, y + h - 5);
            // one cell for each instance the machine runs
            const running = [...(city.containersOn(id)?.running.values() ?? [])];
            const cell = Math.max(5, Math.min(12, (w * 2 - 8) / 4 - 2));
            running.forEach((c, i) => {
                const col = i % 4;
                const row = Math.floor(i / 4);
                const left = x - w + 5 + col * (cell + 2);
                const top = y - h + (small ? 16 : 22) + row * (cell + 2);
                const tone = c.phase === 'CrashLoop' ? COLOURS.red : c.hungAt !== undefined ? COLOURS.amber : APP_COLOURS[c.app];
                g.globalAlpha = up ? 1 : 0.3;
                g.strokeStyle = g.fillStyle = tone;
                if (c.ready && c.hungAt === undefined) g.fillRect(left, top, cell, cell);
                else g.strokeRect(left + 0.5, top + 0.5, cell - 1, cell - 1);
                g.globalAlpha = 1;
            });
        }
    }
};
