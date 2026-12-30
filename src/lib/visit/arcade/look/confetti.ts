/**
 * ConfettiEmitter, shot from cannons either side of the line as a kart makes a lap (owner, 2026-12-14).
 * `ConfettiEmitterBurst` is the pure flight of the paper (seeded: the same lap, the same burst); `ConfettiEmitter` draws
 * it, one thin-instanced flat box a piece, in the `confetti` shader. The sound is `arcade.lapped`'s.
 */
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';
import { createBox, createShaderMaterial, setShaderFloat, type Mesh, type SceneContext, type ShaderMaterial } from '@babylonjs/lite';
import type { Instanced } from '#lib/engine/instancing/batch';
import { Pool } from '#lib/engine/instancing/pool';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { composeToArray, type Vec3Tuple } from '#lib/engine/math/math';
import { rng } from '#lib/core/data/rng';

/** How long a piece flies, how hard it falls, how many fly at most, and how many a cannon fires. */
export const PAPER = { life: 2.8, gravity: 15, max: 420, burst: 70, drag: 0.9 } as const;

/** One piece of paper in flight: where it is, how fast it goes, how old it is. */
export type Flight = {
    at: Vec3Tuple;
    vel: Vec3Tuple;
    age: number;
    hue: number;
    /** How fast it tumbles, in turns a second. */
    spin: number;
};

/** The flight of the paper: fired, falling, tumbling, gone. */
export class ConfettiEmitterBurst {
    readonly pieces: Flight[] = [];
    private bursts = 0;

    /** A cannon fires from `at` up and toward `toward` (a unit step on the ground). */
    fire = (at: Vec3Tuple, toward: readonly [number, number], count: number = PAPER.burst) => {
        const random = rng(1000 + this.bursts++);
        for (let i = 0; i < count && this.pieces.length < PAPER.max; i++) {
            const reach = 3 + random() * 8;
            const across = (random() - 0.5) * 8;
            this.pieces.push({
                at: [...at],
                vel: [toward[0] * reach - toward[1] * across, 17 + random() * 11, toward[1] * reach + toward[0] * across],
                age: 0,
                hue: random(),
                spin: 0.8 + random() * 2.2
            });
        }
    };

    /** The paper `dt` seconds on: it falls, slows in the air, and goes at the end of its flight. */
    step = (dt: number, floor: number) => {
        for (const piece of this.pieces) {
            piece.age += dt;
            const [vx, vy, vz] = piece.vel;
            const slow = Math.exp(-PAPER.drag * dt);
            // the air takes the sideways speed and flutters the fall: it never falls faster than a few a second
            piece.vel = [vx * slow, Math.max(-4, (vy - PAPER.gravity * dt) * (vy < 0 ? slow : 1)), vz * slow];
            piece.at = [piece.at[0] + piece.vel[0] * dt, piece.at[1] + piece.vel[1] * dt, piece.at[2] + piece.vel[2] * dt];
        }
        for (let i = this.pieces.length - 1; i >= 0; i--) if (this.pieces[i].age > PAPER.life || this.pieces[i].at[1] < floor) this.pieces.splice(i, 1);
    };
}

const euler = (x: number, y: number, z: number): [number, number, number, number] => {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(x / 2), Math.sin(x / 2), Math.cos(y / 2), Math.sin(y / 2), Math.cos(z / 2), Math.sin(z / 2)];
    return [sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz];
};

/** One piece of paper, a flat bit of it, its hue in the first column's `w`. */
export class Piece implements Instanced {
    private flight: Flight | undefined;
    private dirty = true;

    get changed() {
        return this.dirty;
    }

    set = (flight: Flight) => {
        this.flight = flight;
        this.dirty = true;
    };

    writeMatrix = (out: Float32Array, offset: number) => {
        const p = this.flight;
        if (!p) return void out.fill(0, offset, offset + 16);
        const turn = p.age * p.spin * Math.PI * 2;
        composeToArray([0.55, 0.06, 0.34], euler(turn, turn * 0.7 + p.hue * 6, turn * 1.3), p.at, out, offset);
        out[offset + 3] = p.hue;
    };

    settle = () => {
        this.dirty = false;
    };
}

/** The most paper there can be in the air: a `Piece` each, made once. */
export type PiecePoolProps = { scene: SceneContext; mesh: Mesh };

export class PiecePool extends Pool<Piece> {
    constructor(props: PiecePoolProps) {
        super({ scene: props.scene, mesh: props.mesh, items: Array.from({ length: PAPER.max }, () => new Piece()) });
    }

    /** Draw exactly `flights` (none: nothing drawn). */
    place = (flights: readonly Flight[]) => {
        const n = Math.min(flights.length, this.capacity);
        for (let i = 0; i < n; i++) this.items[i].set(flights[i]);
        this.fill(n);
    };
}

export type ConfettiEmitterProps = {
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The floor of the pit, in the world: paper that falls to it is gone. */
    floor: number;
};

export class ConfettiEmitter extends Lifecycle {
    private readonly pool: PiecePool;
    private readonly material: ShaderMaterial;
    readonly shower: InstanceType<typeof ConfettiEmitterBurst>;
    private time = 0;
    private shown = false;

    private readonly floor: number;

    constructor(props: ConfettiEmitterProps) {
        super();
        this.shower = new ConfettiEmitterBurst();
        const { scene, shaders, floor } = props;
        this.floor = floor;
        const mesh = createBox(scene.surface.engine, { size: 1 });
        mesh.name = 'arcade-confetti';
        this.material = createShaderMaterial({
            name: 'arcade-confetti',
            ...shaders.get('confetti'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }]
        });
        mesh.material = this.material;
        this.pool = this.own(new PiecePool({ scene, mesh }));
    }

    /** Fire a cannon (in the world) up and toward `toward`. */
    fire = (at: Vec3Tuple, toward: readonly [number, number]) => {
        if (this.shown) this.shower.fire(at, toward);
    };

    setActive = (active: boolean) => {
        this.shown = active;
        if (!active) {
            this.shower.pieces.length = 0;
            this.pool.place([]);
        }
    };

    update = (dt: number) => {
        this.time += dt;
        if (!this.shown) return;
        this.shower.step(dt, this.floor);
        setShaderFloat(this.material, 'time', this.time);
        this.pool.place(this.shower.pieces);
    };
}
