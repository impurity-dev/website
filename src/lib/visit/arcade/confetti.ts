/**
 * ConfettiEmitter, shot from cannons either side of the line as a kart makes a lap (owner, 2026-12-14).
 * `ConfettiEmitterBurst` is the pure flight of the paper (seeded: the same lap, the same burst); `ConfettiEmitter` draws
 * it, one thin-instanced flat box a piece, in the `confetti` shader. The sound is `arcade.lapped`'s.
 */
import { construct, type Make } from '#lib/core/make';
import { Lifecycle } from '#lib/core/lifecycle';
import {
    addToScene,
    createBox,
    createShaderMaterial,
    removeFromScene,
    setShaderFloat,
    setThinInstanceCount,
    setThinInstances,
    type Mesh,
    type SceneContext,
    type ShaderMaterial
} from '@babylonjs/lite';
import type { ShaderLibrary } from '#lib/engine/shaders/library';
import { composeToArray, type Vec3Tuple } from '#lib/engine/shared/math';
import { rng } from '#lib/engine/shared/rng';

/** How long a piece flies, how hard it falls, how many fly at most, and how many a cannon fires. */
export const PAPER = { life: 2.8, gravity: 15, max: 420, burst: 70, drag: 0.9 } as const;

export type Piece = {
    at: Vec3Tuple;
    vel: Vec3Tuple;
    age: number;
    hue: number;
    /** How fast it tumbles, in turns a second. */
    spin: number;
};

/** The flight of the paper: fired, falling, tumbling, gone. */
export class ConfettiEmitterBurst {
    readonly pieces: Piece[] = [];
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

/** The pieces as matrices (Babylon layout), a flat bit of paper each, its hue in the first column's `w`. */
export const paperMatrices = (pieces: readonly Piece[]): Float32Array => {
    const out = new Float32Array(Math.max(1, pieces.length) * 16);
    pieces.forEach((p, i) => {
        const turn = p.age * p.spin * Math.PI * 2;
        composeToArray([0.55, 0.06, 0.34], euler(turn, turn * 0.7 + p.hue * 6, turn * 1.3), p.at, out, i * 16);
        out[i * 16 + 3] = p.hue;
    });
    return out;
};

export type ConfettiEmitterProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    scene: SceneContext;
    shaders: ShaderLibrary;
    /** The floor of the pit, in the world: paper that falls to it is gone. */
    floor: number;
};

export class ConfettiEmitter extends Lifecycle {
    protected readonly make: Make;
    private readonly mesh: Mesh;
    private readonly material: ShaderMaterial;
    readonly shower: InstanceType<typeof ConfettiEmitterBurst>;
    private time = 0;
    private shown = false;

    private readonly floor: number;

    constructor(props: ConfettiEmitterProps) {
        super();
        this.make = props.make ?? construct;
        this.shower = this.make(ConfettiEmitterBurst);
        const { scene, shaders, floor } = props;
        this.floor = floor;
        this.mesh = createBox(scene.surface.engine, { size: 1 });
        this.mesh.name = 'arcade-confetti';
        this.mesh.pickable = false;
        this.material = createShaderMaterial({
            name: 'arcade-confetti',
            ...shaders.get('confetti'),
            attributes: ['position', 'normal'],
            uniforms: ['view', 'viewProjection', { name: 'time', type: 'f32' }]
        });
        this.mesh.material = this.material;
        setThinInstances(this.mesh, new Float32Array(PAPER.max * 16), PAPER.max);
        setThinInstanceCount(this.mesh, 0);
        addToScene(scene, this.mesh);
        this.ownSubscriber(() => removeFromScene(scene, this.mesh));
    }

    /** Fire a cannon (in the world) up and toward `toward`. */
    fire = (at: Vec3Tuple, toward: readonly [number, number]) => {
        if (this.shown) this.shower.fire(at, toward);
    };

    setActive = (active: boolean) => {
        this.shown = active;
        if (!active) {
            this.shower.pieces.length = 0;
            setThinInstanceCount(this.mesh, 0);
        }
    };

    update = (dt: number) => {
        this.time += dt;
        if (!this.shown) return;
        this.shower.step(dt, this.floor);
        const { pieces } = this.shower;
        setShaderFloat(this.material, 'time', this.time);
        if (pieces.length) setThinInstances(this.mesh, paperMatrices(pieces), pieces.length);
        setThinInstanceCount(this.mesh, pieces.length);
    };
}
