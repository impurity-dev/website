/** Draws one moment of the cluster onto a canvas. */
import { NODES, type Cluster } from './cluster';
import { along, comet, curve, progress, strokeWire, wireKey } from '$lib/features/simulations/viz';
import { LAYOUT, WIRES } from './layout';
import { NODE_CPU, cpuUsed } from './state';
import type { NodeId, Packet } from './types';

export const COLOURS = {
	ground: '#070a08',
	text: '#c8d6cc',
	dim: '#6f8a7a',
	green: '#4af2a1',
	amber: '#ffb454',
	red: '#ff5f6d',
	cyan: '#5ccfe6',
	violet: '#c39bff'
} as const;

export const APP_COLOURS: Record<string, string> = {
	web: COLOURS.cyan,
	api: COLOURS.violet,
	jobs: '#d6e86b'
};

/** Colours for terms, so logs that disagree look different. */
const TERMS = ['#4af2a1', '#5ccfe6', '#c39bff', '#ffb454', '#ff8fb1', '#d6e86b'];

const colourOf = ({ message }: Packet) => {
	switch (message.type) {
		case 'vote?':
		case 'vote':
			return COLOURS.amber;
		case 'append':
		case 'appended':
		case 'propose':
			return COLOURS.green;
		case 'traffic':
			return COLOURS.cyan;
		default:
			return '#9fb5ab';
	}
};

/** Chatter that would bury everything else if it were all drawn at full strength. */
const quiet = ({ message }: Packet) =>
	message.type === 'watch' ||
	message.type === 'changes' ||
	message.type === 'endpoints?' ||
	message.type === 'endpoints' ||
	message.type === 'report' ||
	message.type === 'desired' ||
	message.type === 'appended' ||
	(message.type === 'append' && !message.entries.length);

export const draw = (
	g: CanvasRenderingContext2D,
	cluster: Cluster,
	width: number,
	height: number,
	selected: NodeId | undefined
) => {
	const small = width < 620;
	const at = (id: NodeId) => {
		const p = LAYOUT.get(id)!;
		return { x: p.x * width, y: p.y * height, w: p.w * width, h: p.h * height };
	};
	const font = (size: number, weight = 400) =>
		(g.font = `${weight} ${size}px 'JetBrains Mono', monospace`);
	g.clearRect(0, 0, width, height);
	g.lineWidth = 1;

	// every connection is drawn, and the ones carrying something right now are brighter
	const shown = (packet: Packet) =>
		// chatter crosses at its true speed; what matters is slowed enough to be followed
		quiet(packet)
			? (cluster.now - packet.sent) / (packet.arrives - packet.sent)
			: progress(packet, cluster.now);
	const carrying = cluster.drawn.filter((p) => shown(p) <= 1);
	const busy = new Set(carrying.filter((p) => !quiet(p)).map((p) => wireKey(p.from, p.to)));
	for (const [key, wire] of WIRES) {
		const open = cluster.reachable(wire.a, wire.b) && cluster.isUp(wire.a) && cluster.isUp(wire.b);
		g.globalAlpha = busy.has(key) ? 0.42 : open ? 0.12 : 0.1;
		g.strokeStyle = open ? COLOURS.green : COLOURS.red;
		g.setLineDash(open ? [] : [3, 5]);
		strokeWire(g, curve(at(wire.a), at(wire.b), wire.bow));
	}
	g.setLineDash([]);

	font(small ? 8 : 10);
	g.fillStyle = COLOURS.dim;
	g.textAlign = 'left';
	g.globalAlpha = 1;
	g.fillText('STATE STORE', width * 0.015 + width * 0.14, height * 0.035);
	g.fillText('CONTROL PLANE', width * 0.8 + (small ? -6 : 14), height * 0.39);
	g.fillText('MACHINES', 6, height * 0.555);

	// messages in flight
	for (const packet of carrying) {
		const t = shown(packet);
		// the lost ones die half way
		if (t < 0 || t > (packet.lost ? 0.5 : 1)) continue;
		g.globalAlpha = quiet(packet) ? 0.28 : 0.95;
		g.fillStyle = packet.lost ? COLOURS.red : colourOf(packet);
		if (packet.lost && t > 0.38) {
			const here = along(WIRES, at, packet.from, packet.to, t);
			if (!here || quiet(packet)) continue;
			font(11, 700);
			g.textAlign = 'center';
			g.fillText('×', here.x, here.y + 4);
		} else comet(g, WIRES, at, packet.from, packet.to, t, quiet(packet) ? 2 : 4);
	}

	for (const { id, tier } of NODES) {
		const { x, y, w, h } = at(id);
		const status = cluster.status.get(id)!;
		const raft = cluster.raft.get(id);
		const machine = cluster.truth.machines.get(id);
		let colour: string = COLOURS.green;
		const lines: string[] = [];
		if (!status.up) {
			colour = COLOURS.red;
			lines.push('no power');
		} else if (raft) {
			colour =
				raft.role === 'leader'
					? COLOURS.amber
					: raft.role === 'follower'
						? COLOURS.green
						: COLOURS.violet;
			lines.push(`${raft.role === 'follower' ? '' : `${raft.role} `}t${raft.term}`);
		} else if (tier === 'control') {
			const held = (['scheduler', 'controllers'] as const).filter((l) => cluster.holder(l) === id);
			if (held.length) colour = COLOURS.amber;
			lines.push(...(held.length ? held.map((l) => `★ ${l}`) : ['standby']));
		} else if (machine) {
			if (!machine.ready) colour = COLOURS.red;
			else if (machine.unschedulable) colour = COLOURS.amber;
			lines.push(
				!machine.ready
					? 'NotReady'
					: machine.draining
						? 'draining'
						: machine.unschedulable
							? 'cordoned'
							: `cpu ${cpuUsed(cluster.truth, id)}/${NODE_CPU}`
			);
		} else {
			lines.push(`${(cluster.metrics.success * 100).toFixed(0)}% ok`);
		}
		if (status.up && status.slow) lines.push('SLOW');

		g.globalAlpha = 1;
		g.fillStyle = COLOURS.ground;
		g.fillRect(x - w, y - h, w * 2, h * 2);
		if (status.cut) {
			g.globalAlpha = 0.14;
			g.fillStyle = COLOURS.red;
			g.fillRect(x - w, y - h, w * 2, h * 2);
			g.globalAlpha = 1;
		}
		g.strokeStyle = status.cut ? COLOURS.red : colour;
		g.lineWidth = raft?.role === 'leader' && status.up ? 3 : 1.5;
		if (status.cut || status.slow) g.setLineDash([4, 3]);
		g.strokeRect(x - w, y - h, w * 2, h * 2);
		g.setLineDash([]);
		if (id === selected) {
			g.strokeStyle = '#fff';
			g.lineWidth = 1;
			g.strokeRect(x - w - 4, y - h - 4, w * 2 + 8, h * 2 + 8);
		}
		g.lineWidth = 1;
		g.textAlign = 'center';
		const line = small ? 10 : 13;
		let top = y - h + line;
		font(small ? 9 : 11, 700);
		g.fillStyle = status.up ? COLOURS.text : COLOURS.red;
		g.fillText(id, x, top);
		font(small ? 7.5 : 10);
		g.fillStyle = colour;
		for (const text of lines) g.fillText(text, x, (top += line));

		if (raft) {
			// the tail of its log: colour = term, solid = committed
			const cell = small ? 4 : 6;
			const shown = 12;
			const first = Math.max(0, raft.log.length - shown);
			for (let i = 0; i < shown; i++) {
				const entry = raft.log[first + i];
				if (!entry) continue;
				const left = x - (shown * cell) / 2 + i * cell;
				g.fillStyle = g.strokeStyle = TERMS[entry.term % TERMS.length];
				if (first + i < raft.commitIndex) g.fillRect(left, y + h + 3, cell - 1, cell);
				else g.strokeRect(left + 0.5, y + h + 3.5, cell - 2, cell - 1);
			}
		}

		if (!machine || !status.up) continue;
		// what is really running here, whatever the control plane believes
		const containers = [...cluster.agents.get(id)!.containers.values()].sort((a, b) =>
			a.name.localeCompare(b.name)
		);
		const columns = 2;
		const gap = 3;
		const cellW = (w * 2 - 8 - gap) / columns;
		const room = y + h - 4 - (top + 6);
		const cellH = Math.min(
			small ? 13 : 19,
			room / Math.max(4, Math.ceil(containers.length / 2)) - gap
		);
		containers.forEach((c, i) => {
			const left = x - w + 4 + (i % columns) * (cellW + gap);
			const upper = top + 6 + Math.floor(i / columns) * (cellH + gap);
			const crashing = c.phase === 'CrashLoop';
			const tone = crashing || c.hungAt !== undefined ? COLOURS.red : APP_COLOURS[c.app];
			// an instance the control plane has already replaced is drawn hollow and faint
			const orphan = !cluster.truth.instances.has(c.name);
			g.globalAlpha = orphan ? 0.4 : 1;
			g.strokeStyle = tone;
			if (c.ready) {
				g.fillStyle = tone;
				g.fillRect(left, upper, cellW, cellH);
				g.fillStyle = COLOURS.ground;
			} else {
				g.setLineDash(c.phase === 'Starting' ? [3, 2] : []);
				g.strokeRect(left + 0.5, upper + 0.5, cellW - 1, cellH - 1);
				g.setLineDash([]);
				g.fillStyle = tone;
			}
			if (cellH >= 9) {
				font(small ? 7 : 9, 700);
				g.fillText(
					crashing ? '↻ crash' : `${c.app}${small ? '' : ` ${c.version}`}`,
					left + cellW / 2,
					upper + cellH / 2 + 3
				);
			}
			g.globalAlpha = 1;
		});
	}

	// what has nowhere to go
	if (cluster.pending) {
		font(small ? 9 : 11, 700);
		g.textAlign = 'right';
		g.fillStyle = COLOURS.amber;
		g.fillText(`${cluster.pending} Pending: waiting for room`, width - 8, height * 0.555);
	}
};
