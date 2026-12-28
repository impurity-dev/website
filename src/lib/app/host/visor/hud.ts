/**
 * What is laid over the world for the page: labels on the realm's things, and the visor (the way the head points and what it holds,
 * or the thing looked at, whose command is offered at the prompt). Each is told to the page
 * only when it has changed.
 */
import type { Events } from '#lib/app/stage/messages';
import type { Announces } from '#lib/core/messaging/channels';
import { bearing } from '#lib/engine/cameras/head';
import { worldToScreen, type ScreenPoint, type View } from '#lib/engine/scene/framing';
import type { Marker, PlacedMarker, Sight } from '#lib/engine/scene/realm';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { WAY, type Hold } from '#lib/player/head';
import type { ShotPhase, ThreatKind } from '#lib/visit/story';
import type { AlertKind } from '#lib/kit/alert';
import type { ActiveAlert } from './alert/visor-alerts';

/** How far from the middle of the view something can be and still be what is looked at. */
const REGARD = 0.35;
const UPRIGHT = 0.5;
/** How strongly something merely looked at is lit. */
export const GLANCE = 0.6;

/** A crosshair on a way that may be taken: where on screen (percent), what to type, how surely it is being typed. */
export type Aim = {
    x: number;
    y: number;
    label: string;
    /** How far the head has come round to it as it is typed (0: not being typed). */
    held: number;
    /** Off the edge of the view: shown at the edge, pointing the way. */
    off: boolean;
    /** The colours of those pointing down it (none: no one is; two: they disagree). */
    tones: readonly string[];
};

/** A tag on a process that may be killed: where on screen (percent), or at the edge toward it. */
export type Tag = { x: number; y: number; pid: number; off: boolean };

/** How many tags are shown at once of the pack behind you, and of the others in front. */
const TAGGED = 3;
/** Tags keep between these, down the view (percent): clear of the HUD above and the prompt below. */
const TAG_BAND = [16, 80] as const;

/**
 * Tags for the processes there are, nearest first: the pack's wherever they are (at the edge, off
 * the view), the others only where they are seen.
 */
export const tagsOf = (view: View, targets: readonly { pid: number; chaser: boolean; at: Vec3Tuple }[]): Tag[] => {
    const tags = targets.map(({ pid, chaser, at }) => {
        const { x, y, off } = aimOf(view, at, '', 0);
        return { x, y, pid, off, chaser };
    });
    return [...tags.filter((t) => t.chaser).slice(0, TAGGED), ...tags.filter((t) => !t.chaser && !t.off).slice(0, TAGGED)].map(({ x, y, pid, off }) => ({
        x,
        y: Math.max(TAG_BAND[0], Math.min(TAG_BAND[1], y)),
        pid,
        off
    }));
};

/** The shot, at the centre of the screen: which part it is in and how long that part takes (the page animates it). */
export type ShotCue = { phase: Exclude<ShotPhase, 'idle'>; seconds: number };

/** What comes at you: where it is on screen, or at the edge toward it (an arrow pointing the way to turn). */
type Threat = { x: number; y: number; off: boolean; kind: ThreatKind; pid: number; seconds: number };

/** Where the shot is aimed: a reticle on each, or at the edge toward it. */
type Lock = {
    x: number;
    y: number;
    off: boolean;
    pid: number;
    /** The outline round the body: its middle and height on screen, in percent. */ body: { y: number; h: number } | undefined;
};

/** What the visor shows: the way the head points, what it has hold of, and the ways on offer. */
export type Visor = {
    /** Degrees round from east, 0..359. */
    heading: number;
    /** Degrees up (+) or down (-) from level. */
    pitch: number;
    /** How many times the view is zoomed in (1: not), to a tenth. */
    zoom: number;
    /** What is being faced or looked at: where on screen, in percent, and how surely. */
    lock: { x: number; y: number; label: string; strength: number } | undefined;
    aims: Aim[];
    /** The processes tagged now. */
    tags: Tag[];
    /** The deck's shots: where on screen each lands and leaves from (percent), and which it is. */
    beams: { x: number; y: number; from: [number, number]; id: number; pulse: boolean }[];
    /** The shot being charged, fired or recharged (none: ready). */
    shot: ShotCue | undefined;
    /** What the shot is aimed at, while it is away. */
    locks: Lock[];
    /** What is coming at you now, nearest the head first. */
    threats: Threat[];
    /** Alerts: a flash, and an arrow at the edge toward where each comes from (`alerts.ts`). */
    alerts: AlertView[];
    /** How wrong the visor is, 0 to 1: it rattles, tears and flickers. */
    glitch: number;
    /** Whether the run is on (owner, 2026-12-28): the whole visor is red through the chase, danger and warning flashing. */
    chased: boolean;
    /** Where the cursor is on the view, in percent: it goes to what is aimed at. */
    cursor: { x: number; y: number };
    /** What is near, on the radar: right and ahead of you, each -1 to 1 across the radar's reach, and what it is. */
    radar: Blip[];
    /** What the visor tries to lock on and cannot: where on screen. */
    tracking: { x: number; y: number; off: boolean; status?: 'null'; pid?: number } | undefined;
};

/** What the radar shows of what is about you. */
/** `npc`: someone about their business (white). `enemy`: a process after you (red). `threat`: one coming for you now. `scan`: what the visor scans (orange). `way`: a way to run. `glitch`: something flickering badly (red, flickering). `maw`: the mouth that pursues you (a big red ring). */
export type BlipKind = 'npc' | 'enemy' | 'threat' | 'scan' | 'way' | 'glitch' | 'maw';
export type Blip = { x: number; y: number; kind: BlipKind; /** Out past the radar's reach, held at its edge. */ far: boolean };

/** How fast the cursor goes to what it is aimed at (a share of the way a second, as an exponential: quick, then easing in). */
const CURSOR_RATE = 9;

/** How far the radar sees (the world's units). */
export const RADAR_REACH = 80;

/** Where `at` is on the radar, from `from` looking along `yaw`: to the right and ahead, in the radar's own unit. */
export const blipOf = (from: Vec3Tuple, yaw: number, at: Vec3Tuple, kind: BlipKind): Blip => {
    const [dx, dz] = [at[0] - from[0], at[2] - from[2]];
    const reach = Math.hypot(dx, dz);
    const a = Math.atan2(dz, dx) - yaw;
    const k = Math.min(1, reach / RADAR_REACH);
    return { x: Math.round(-Math.sin(a) * k * 100) / 100, y: Math.round(Math.cos(a) * k * 100) / 100, kind, far: reach > RADAR_REACH };
};

/** An alert as drawn: its kind, how much of it is left (1 just raised to 0 over), and where it points (none: all round). */
type AlertView = { id: number; kind: AlertKind; level: number; at: { x: number; y: number; off: boolean } | undefined };

export type MarkerListener = (markers: PlacedMarker[]) => void;
export type VisorListener = (visor: Visor) => void;

/** A point on screen as percent across and down. */
const percent = (v: number) => Math.round((v + 1) * 500) / 10;

/** Markers where their things are on screen (those off it are kept, hidden). */
export const placeMarkers = (markers: readonly Marker[], view: View): PlacedMarker[] =>
    markers.map(({ at, ...marker }) => {
        const { at: screen, depth } = worldToScreen(view, at);
        const shown = depth >= 1 && Math.abs(screen[0]) <= 1.05 && Math.abs(screen[1]) <= 1.05;
        return {
            ...marker,
            shown,
            x: shown ? percent(screen[0]) : 0,
            y: shown ? percent(-screen[1]) : 0
        };
    });

/** How far in from the edge a crosshair off the view is kept, in percent. */
const EDGE = 6;

/**
 * A crosshair for a way at `at`: where it is on screen, or, off it (or behind), at the edge of the
 * view the way it lies, so every way on offer can be seen at once.
 */
export const aimOf = (view: View, at: Vec3Tuple, label: string, held: number): Aim => {
    const { at: screen, depth } = worldToScreen(view, at);
    // (behind, it is already far off the edge on the side it lies)
    let [x, y] = [screen[0], -screen[1]];
    const off = depth <= 0 || Math.abs(x) > 0.94 || Math.abs(y) > 0.9;
    if (off) {
        const k = Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.9, 1e-6);
        [x, y] = [x / k, y / k];
    }
    const pct = (v: number, edge: number) => Math.round(Math.max(edge, Math.min(100 - edge, (v + 1) * 50)) * 10) / 10;
    return {
        x: pct(x, EDGE),
        y: pct(y, EDGE),
        label,
        held: Math.round(held * 20) / 20,
        off,
        tones: []
    };
};

/** How far a body reaches above and below its middle (the point the deck aims at), in the world's units. */
const BODY = { above: 2.4, below: 4.6 } as const;

/** Where the glove's beam lands on screen (at the edge toward it, off the view). */
const beamOf = (view: View, { at, id, pulse = false }: { at: Vec3Tuple; id: number; pulse?: boolean }, from: [number, number]) => {
    const { x, y } = aimOf(view, at, '', 0);
    return { x, y, id, pulse, from: from.map((v) => Math.round(v * 10) / 10) as [number, number] };
};

/** Where a body about `at` (its middle) stands on screen, head to foot: its middle and height, in percent. */
const bodyOf = (view: View, at: Vec3Tuple) => {
    const top = worldToScreen(view, [at[0], at[1] + BODY.above, at[2]]);
    const foot = worldToScreen(view, [at[0], at[1] - BODY.below, at[2]]);
    if (top.depth <= 0 || foot.depth <= 0) return undefined;
    return { y: percent(-(top.at[1] + foot.at[1]) / 2), h: Math.round(Math.min(90, Math.abs(top.at[1] - foot.at[1]) * 50) * 10) / 10 };
};

const NO_ALERTS = { active: [], glitch: 0, tracking: undefined } as const;

/** Where `at` is on screen, or at the edge toward it. */
const whereOn = (view: View, at: Vec3Tuple) => {
    const { x, y, off } = aimOf(view, at, '', 0);
    return { x, y, off };
};

/** Calls `tell` only when what it is given differs from last time. */
const onChange = <T>(tell: (value: T) => void) => {
    let last = '';
    return (value: T) => {
        const key = JSON.stringify(value);
        if (key === last) return;
        last = key;
        tell(value);
    };
};

export type HudProps = {
    events: Announces<Pick<Events, 'world.regarded' | 'world.targets'>>;
    listeners: { markers: MarkerListener; visor: VisorListener };
};

export class Hud {
    private readonly markers: (placed: PlacedMarker[]) => void;
    private readonly visor: (visor: Visor) => void;
    /** The command offered for what is being looked at. */
    private offered: string | undefined;

    /** The processes last told of. */
    private pids = '';

    /** Where the cursor is on the view (percent): it travels to what is aimed at, and back to the middle. */
    private cursor = { x: 50, y: 50 };

    /** The cursor a frame on: eased toward `goal` (none: the middle), at once under reduced motion. */
    private cursorOf = (goal: { x: number; y: number } | undefined, wall: number, reduced: boolean) => {
        const to = goal ?? { x: 50, y: 50 };
        const k = reduced ? 1 : 1 - Math.exp(-wall * CURSOR_RATE);
        this.cursor = { x: this.cursor.x + (to.x - this.cursor.x) * k, y: this.cursor.y + (to.y - this.cursor.y) * k };
        return { x: Math.round(this.cursor.x * 10) / 10, y: Math.round(this.cursor.y * 10) / 10 };
    };

    constructor(private readonly props: HudProps) {
        this.markers = onChange(props.listeners.markers);
        this.visor = onChange(props.listeners.visor);
    }

    /** Lay the labels of what is shown (nothing while travelling or watching the arrival). */
    label = (view: View, shown: { markers: Marker[] }) => {
        this.markers(placeMarkers(shown.markers, view));
    };

    /**
     * Light what the head holds, or else what the viewer has turned their head onto, and say so:
     * the visor's lock, and the command offered for it. `regard` lights the thing in the realm.
     */
    regard = ({
        view,
        held,
        sights,
        looking,
        regard,
        aims = [],
        targets = [],
        shots = [],
        from = [84, 102],
        zoom = 1,
        shot,
        locked = [],
        threats = [],
        alerts = NO_ALERTS,
        chased = false,
        blips = [],
        wall = 0,
        reduced = false
    }: {
        view: View;
        /** What a typed line has the head hold, while at rest. */
        held: Hold | undefined;
        /** What could be looked at, while the viewer looks about at rest. */
        sights: readonly Sight[] | undefined;
        looking: boolean;
        regard: (key: string | undefined, strength: number) => void;
        /** The ways on offer, each where it is aimed. */
        aims?: readonly { word: string; at: Vec3Tuple; tones?: readonly string[] }[];
        /** The processes that may be killed, nearest first. */
        targets?: readonly { pid: number; chaser: boolean; at: Vec3Tuple }[];
        /** The deck's shots, while they last. */
        shots?: readonly { at: Vec3Tuple; id: number; pulse?: boolean }[];
        /** Where the deck's emitter is on screen (percent): the shot leaves from it. */
        from?: [number, number];
        /** How many times the view is zoomed in. */
        zoom?: number;
        /** The shot in hand now, if one is. */
        shot?: ShotCue;
        /** Seconds of the wall this frame, and whether less motion is asked for: the cursor's way to what it is aimed at. */
        wall?: number;
        reduced?: boolean;
        /** What is about you, to be placed on the radar. */
        blips?: readonly { at: Vec3Tuple; kind: BlipKind }[];
        /** The alerts now raised (`alerts.ts`), what the visor is trying to lock on, and how wrong it is. */
        alerts?: { active: readonly ActiveAlert[]; glitch: number; tracking: Vec3Tuple | undefined; status?: 'null'; pid?: number };
        /** The chase is on. */
        chased?: boolean;
        /** What the shot is aimed at. */
        locked?: readonly { pid: number; at: Vec3Tuple }[];
        /** What is coming at you, and the seconds until it lands. */
        threats?: readonly { pid: number; at: Vec3Tuple; kind: ThreatKind; seconds: number }[];
    }) => {
        const onScreen = (point: Vec3Tuple): ScreenPoint | undefined => {
            const { at, depth } = worldToScreen(view, point);
            return depth > 0 ? at : undefined;
        };
        const place = (at: ScreenPoint, label: string, strength: number) => ({
            x: Math.round((Math.max(-0.96, Math.min(0.96, at[0])) + 1) * 500) / 10,
            y: Math.round((Math.max(-0.96, Math.min(0.96, -at[1])) + 1) * 500) / 10,
            label,
            strength: Math.round(strength * 20) / 20
        });
        let lock: Visor['lock'];
        /** Whether the lock is of a word being typed (not merely a thing the view has fallen on). */
        let typed = false;
        let command: string | undefined;
        let key: string | undefined;
        // a way on offer being typed is shown by its own crosshair
        if (held && !held.what.startsWith(WAY)) {
            const at = onScreen(held.at);
            if (at) {
                lock = place(at, held.what.split('/').pop()!, held.amount);
                typed = true;
            }
            key = held.what;
        } else if (looking && !held) {
            let nearest = REGARD;
            for (const sight of sights ?? []) {
                const at = onScreen(sight.at);
                if (!at) continue;
                // across counts for more than up and down: a head is turned, not craned
                const off = Math.hypot(at[0] * view.aspect, at[1] * UPRIGHT);
                if (off >= nearest) continue;
                nearest = off;
                lock = place(at, sight.label, GLANCE);
                command = sight.command;
                key = sight.key;
            }
        }
        regard(key, held ? held.amount : key ? GLANCE : 0);
        if (command !== this.offered) {
            this.offered = command;
            this.props.events.emit('world.regarded', { command });
        }
        const pids = targets.map((t) => t.pid);
        if (pids.join() !== this.pids) {
            this.pids = pids.join();
            this.props.events.emit('world.targets', { pids });
        }
        const { yaw, pitch } = bearing(view.pose);
        const locks = locked.map(({ pid, at }) => {
            const { x, y, off } = aimOf(view, at, '', 0);
            return { x, y, off, pid, body: off ? undefined : bodyOf(view, at) };
        });
        const tracking = alerts.tracking && { ...whereOn(view, alerts.tracking), status: alerts.status, ...(alerts.pid === undefined ? {} : { pid: alerts.pid }) };
        // the cursor goes to what is being aimed at (the head is not ours to turn: the cursor does the looking): a scan, a lone shot, or a `cd` look
        const goal = tracking && !tracking.off ? tracking : locks.length === 1 && !locks[0].off ? locks[0] : typed ? lock : undefined;
        this.visor({
            heading: (Math.round((yaw * 180) / Math.PI) + 360) % 360,
            pitch: Math.round((pitch * 180) / Math.PI),
            zoom: Math.round(zoom * 10) / 10,
            lock,
            aims: aims.map(({ word, at, tones = [] }) => ({
                ...aimOf(view, at, `cd ${word}`, held?.what === WAY + word ? held.amount : 0),
                tones
            })),
            tags: tagsOf(view, targets),
            beams: shots.map((one) => beamOf(view, one, from)),
            shot,
            locks,
            alerts: alerts.active.map(({ id, kind, at, left, total }) => ({ id, kind, level: Math.round((left / total) * 20) / 20, at: at && whereOn(view, at) })),
            glitch: alerts.glitch,
            chased,
            radar: blips.map(({ at, kind }) => blipOf(view.pose.position, yaw, at, kind)),
            tracking,
            cursor: this.cursorOf(goal, wall, reduced),
            threats: threats.map(({ pid, at, kind, seconds }) => {
                const { x, y, off } = aimOf(view, at, '', 0);
                return { x, y, off, kind, pid, seconds: Math.round(seconds * 10) / 10 };
            })
        });
    };
}
