/** Draws one moment of the pipeline onto a canvas. */
import { along, comet, curve, progress, strokeWire, wireKey } from '#lib/sims/viz';
import { LAYOUT, WIRES } from './layout';
import { REGIONS, SLOTS, TOPICS, PARTITIONS, type Packet } from './model';
import { NODES, regionOf, type Pipeline } from './system';

export const COLOURS = {
	ground: '#070a08',
	text: '#dbe7df',
	dim: '#6f8a7a',
	green: '#4af2a1',
	amber: '#ffb454',
	red: '#ff5f6d',
	cyan: '#5ccfe6',
	violet: '#c39bff',
	lime: '#d6e86b'
} as const;

export const KIND_COLOURS = {
	producer: COLOURS.cyan,
	broker: COLOURS.green,
	consumer: COLOURS.violet,
	mirror: COLOURS.lime,
	graph: '#ff8fb1'
} as const;

/** What each kind of traffic looks like; the legend under the picture uses the same. */
export const TRAFFIC = [
	{ label: 'produce', colour: COLOURS.cyan },
	{ label: 'replicate', colour: COLOURS.green },
	{ label: 'consume', colour: COLOURS.violet },
	{ label: 'apply to graph', colour: '#ff8fb1' },
	{ label: 'cross-region mirror', colour: COLOURS.lime },
	{ label: 'lost', colour: COLOURS.red }
] as const;

const look = ({ from, to, message }: Packet): { colour: string; size: number } => {
	const mirrored = from.startsWith('mirror') || to.startsWith('mirror');
	const bulk = (n: number) => Math.min(6.5, 3.2 + n * 0.35);
	switch (message.type) {
		case 'produce':
			return {
				colour: mirrored ? COLOURS.lime : COLOURS.cyan,
				size: bulk(message.batch.length)
			};
		case 'records':
			return {
				colour: mirrored ? COLOURS.lime : COLOURS.violet,
				size: bulk(message.events.length)
			};
		case 'copy':
			return message.records.length
				? { colour: COLOURS.green, size: bulk(message.records.length) }
				: { colour: '#4d6b5a', size: 1.6 };
		case 'apply':
			return { colour: '#ff8fb1', size: 4 };
		// requests and acknowledgements: there, but quietly
		default:
			return { colour: '#7f978b', size: 1.8 };
	}
};

const slotLabel = (slot: string) => `${slot.startsWith('local') ? 'L' : 'R'}${slot.slice(-1)}`;

export const draw = (
	g: CanvasRenderingContext2D,
	pipeline: Pipeline,
	width: number,
	height: number,
	selected: string | undefined
) => {
	const small = width < 620;
	const at = (id: string) => {
		const p = LAYOUT.get(id)!;
		return { x: p.x * width, y: p.y * height, w: p.w * width, h: p.h * height };
	};
	const font = (size: number, weight = 400) =>
		(g.font = `${weight} ${size}px 'JetBrains Mono', monospace`);
	g.clearRect(0, 0, width, height);
	g.lineWidth = 1;

	// the two regions, and the wide-area link between them
	for (const region of REGIONS) {
		const top = region === 'east' ? 2 : height * 0.532;
		g.globalAlpha = 1;
		g.fillStyle = 'rgba(92, 207, 230, 0.025)';
		g.fillRect(2, top, width - 4, height * 0.466);
		g.strokeStyle = 'rgba(92, 207, 230, 0.14)';
		g.strokeRect(2.5, top + 0.5, width - 5, height * 0.466 - 1);
		font(small ? 8 : 10, 700);
		g.fillStyle = COLOURS.dim;
		g.textAlign = 'left';
		g.fillText(
			`REGION ${region.toUpperCase()}`,
			8,
			region === 'east' ? 14 : height * 0.532 + height * 0.466 - 7
		);
	}
	g.strokeStyle = g.fillStyle = pipeline.partitioned ? COLOURS.red : COLOURS.lime;
	g.globalAlpha = pipeline.partitioned ? 1 : 0.5;
	g.setLineDash(pipeline.partitioned ? [3, 6] : [10, 6]);
	g.beginPath();
	g.moveTo(0, height / 2);
	g.lineTo(width, height / 2);
	g.stroke();
	g.setLineDash([]);
	font(small ? 8 : 10, 700);
	g.textAlign = 'right';
	g.fillText(
		pipeline.partitioned
			? '✂ LINK CUT: BOTH SIDES STILL WRITABLE'
			: `wide-area link · ${110 + pipeline.wideDelay}ms`,
		width - 8,
		height / 2 - 5
	);

	// requests, acknowledgements and idle heartbeats would bury the data, so only the
	// messages that carry something are drawn
	const carrying = pipeline.drawn.filter(
		(p) => look(p).size > 2 && progress(p, pipeline.now) <= 1
	);

	// every connection is drawn, and the ones carrying something right now are brighter
	const busy = new Set(carrying.map((p) => wireKey(p.from, p.to)));
	for (const [key, wire] of WIRES) {
		const wide = regionOf(wire.a) !== regionOf(wire.b);
		const open =
			pipeline.reachable(wire.a, wire.b) && pipeline.isUp(wire.a) && pipeline.isUp(wire.b);
		g.globalAlpha = busy.has(key) ? 0.42 : wide ? 0.05 : 0.1;
		g.strokeStyle = open ? (wide ? COLOURS.lime : COLOURS.green) : COLOURS.red;
		g.setLineDash(open ? [] : [3, 5]);
		strokeWire(g, curve(at(wire.a), at(wire.b), wire.bow));
	}
	g.setLineDash([]);

	for (const packet of carrying) {
		const t = progress(packet, pipeline.now);
		// the lost ones die half way
		if (packet.lost && t > 0.55) continue;
		const { colour, size } = look(packet);
		g.globalAlpha = 0.95;
		g.fillStyle = packet.lost ? COLOURS.red : colour;
		if (packet.lost && t > 0.38) {
			const here = along(WIRES, at, packet.from, packet.to, t);
			if (!here) continue;
			font(12, 700);
			g.textAlign = 'center';
			g.fillText('×', here.x, here.y + 4);
		} else comet(g, WIRES, at, packet.from, packet.to, t, size + 0.8);
	}

	for (const { id, kind, region } of NODES) {
		const { x, y, w, h } = at(id);
		const status = pipeline.status.get(id)!;
		let colour: string = KIND_COLOURS[kind];
		let detail = '';
		let alarm = false;
		if (kind === 'producer') {
			const waiting = pipeline.producers
				.get(id)!
				.outbox.reduce((n, box) => n + box.queue.length, 0);
			detail = `outbox ${waiting}`;
			alarm = waiting > 12;
		} else if (kind === 'consumer') {
			const owned = SLOTS.filter((s) => pipeline.groups[region].owners.get(s) === id);
			const lag = owned.reduce(
				(n, s) =>
					n +
					Math.max(
						0,
						pipeline.committedEnd(region, s) - pipeline.groups[region].offsets.get(s)!
					),
				0
			);
			detail = `lag ${lag}`;
			alarm = lag > 20;
		} else if (kind === 'mirror') {
			const lag = pipeline.mirrorLag(region);
			detail = `behind ${lag}`;
			alarm = lag > 14;
		} else if (kind === 'graph') {
			detail = `${pipeline.graphs[region].size} events`;
		}
		if (alarm) colour = COLOURS.amber;
		if (!status.up) colour = COLOURS.red;

		g.globalAlpha = 1;
		g.fillStyle = COLOURS.ground;
		g.fillRect(x - w, y - h, w * 2, h * 2);
		g.strokeStyle = colour;
		g.lineWidth = 1.4;
		if (status.slow) g.setLineDash([4, 3]);
		g.shadowColor = colour;
		g.shadowBlur = status.up ? 7 : 0;
		g.strokeRect(x - w, y - h, w * 2, h * 2);
		g.shadowBlur = 0;
		g.setLineDash([]);
		if (id === selected) {
			g.strokeStyle = '#fff';
			g.lineWidth = 1;
			g.strokeRect(x - w - 4, y - h - 4, w * 2 + 8, h * 2 + 8);
		}
		g.lineWidth = 1;
		g.textAlign = 'center';
		const name = small ? id.replace('consumer', 'cons').replace('broker-', 'bkr-') : id;
		font(small ? 8 : 11, 700);
		g.fillStyle = status.up ? COLOURS.text : COLOURS.red;
		const broker = kind === 'broker';
		g.fillText(name, x, y - h + (small ? 10 : 14));

		if (broker) {
			// one cell per partition: solid = leads, outlined = in sync, red = behind
			const cellW = (w * 2 - 10) / PARTITIONS - 2;
			const cellH = Math.max(6, (h * 2 - (small ? 18 : 24)) / 2 - 2);
			TOPICS.forEach((topic, row) => {
				for (let p = 0; p < PARTITIONS; p++) {
					const slot = `${topic}-${p}`;
					const partition = pipeline.partitions[region].get(slot)!;
					const left = x - w + 5 + p * (cellW + 2);
					const upper = y - h + (small ? 14 : 20) + row * (cellH + 2);
					const leads = status.up && partition.leader === id;
					const synced = status.up && partition.inSync.has(id);
					const tone =
						!synced && !leads ? COLOURS.red : row ? COLOURS.lime : COLOURS.green;
					g.strokeStyle = g.fillStyle = tone;
					g.globalAlpha = status.up ? 1 : 0.35;
					if (leads) g.fillRect(left, upper, cellW, cellH);
					else g.strokeRect(left + 0.5, upper + 0.5, cellW - 1, cellH - 1);
					if (cellH >= 9) {
						font(small ? 7 : 9, 700);
						g.fillStyle = leads ? COLOURS.ground : tone;
						g.fillText(
							`${slotLabel(slot)}${leads ? '★' : ''}`,
							left + cellW / 2,
							upper + cellH / 2 + 3
						);
					}
					g.globalAlpha = 1;
				}
			});
			continue;
		}
		font(small ? 7.5 : 10);
		g.fillStyle = colour;
		const line = !status.up ? 'down' : status.slow ? `${detail} · slow` : detail;
		g.fillText(line, x, y + (small ? 7 : 8));
		const dead = pipeline.deadLetters[region].length;
		if (kind === 'graph' && dead) {
			g.fillStyle = COLOURS.amber;
			g.fillText(`DLQ ${dead}`, x, y + h - 5);
		}
		if (kind === 'consumer' && status.up && h > 18) {
			g.fillStyle = COLOURS.dim;
			g.fillText(
				SLOTS.filter((s) => pipeline.groups[region].owners.get(s) === id)
					.map(slotLabel)
					.join(' '),
				x,
				y + h - 5
			);
		}
	}
};
