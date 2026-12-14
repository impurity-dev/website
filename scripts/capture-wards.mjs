/**
 * Pictures of the city's wards, at both sizes every visible change is checked at. Plays in a
 * headless Chrome (Playwright's `chrome-headless-shell`, muted) against `pnpm preview`:
 * through the opening, then on foot from ward to ward, opening each way as it goes.
 *
 *   pnpm build && pnpm preview &
 *   node scripts/capture-wards.mjs <outdir> [steps...]
 *
 * A step is `jump:<landmark>` (the admin map takes you to `plaza:<landmark>`, or to any landmark's id, as `jump:summit:tower`, or to a `beat:`, `chapter:`, `section:`, `lesson:` or `blackout:` node as it is, and shoots; the
 * quick way, and the only one that works now the opening cannot be skipped), `go:<place>` (walk there and shoot), `pass:<place>` (walk there, no picture),
 * `type:<line>` (type it and shoot, e.g. `type:look tower` or `type:intro`) `perf:<name>` (frame time over 300 frames), or `shot:<name>`
 * (shoot where you are), or `drag:<dx>,<dy>` (drag the view that many px right and down, then shoot), or `list:nodes` (print every State map node id, to pick a `jump:` from). Pictures are numbered in the order taken. With no steps, the journey
 * is walked.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const [outdir, ...asked] = process.argv.slice(2);
if (!outdir) {
	console.error('usage: node scripts/capture-wards.mjs <outdir> [go:|pass:|type:|shot:...]');
	process.exit(1);
}
const out = resolve(outdir);
mkdirSync(out, { recursive: true });
const URL_ = process.env.CAPTURE_URL ?? 'http://localhost:4173/';
const PORT = 9333;
const SIZES = [
	[1600, 900],
	[390, 780]
];
const JOURNEY = [
	'edge',
	'service-row',
	'cache-market',
	'ledger-quarter',
	'canals',
	'derived-yards'
];
const steps = asked.length ? asked : JOURNEY.map((w) => `go:${w}`);
const jumping = steps[0]?.startsWith('jump:');

const cache = join(homedir(), '.cache/ms-playwright');
const shell = readdirSync(cache)
	.filter((d) => d.startsWith('chromium_headless_shell-'))
	.sort()
	.at(-1);
const inner = readdirSync(join(cache, shell)).find((d) => d.startsWith('chrome-'));
const profile = join(out, '.profile');
const chrome = spawn(
	join(cache, shell, inner, 'chrome-headless-shell'),
	[
		`--remote-debugging-port=${PORT}`,
		'--mute-audio',
		'--enable-unsafe-webgpu',
		'--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan',
		'--use-angle=vulkan',
		'--disable-vulkan-surface',
		`--user-data-dir=${profile}`,
		'about:blank'
	],
	{ stdio: 'ignore' }
);

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
let socket;
let id = 0;
const waiting = new Map();
const send = (method, params = {}) =>
	new Promise((done) => {
		waiting.set(++id, done);
		socket.send(JSON.stringify({ id, method, params }));
	});
const run = async (expression) =>
	(await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;

const runAsync = async (expression) =>
	(await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result
		?.value;

const type = async (line) => {
	await run(`[...document.querySelectorAll('input')].at(-1)?.focus()`);
	await send('Input.insertText', { text: line });
	for (const kind of ['keyDown', 'keyUp'])
		await send('Input.dispatchKeyEvent', {
			type: kind,
			key: 'Enter',
			code: 'Enter',
			windowsVirtualKeyCode: 13,
			text: kind === 'keyDown' ? '\r' : undefined
		});
	await sleep(600);
};

const size = ([width, height]) =>
	send('Emulation.setDeviceMetricsOverride', {
		width,
		height,
		deviceScaleFactor: 1,
		mobile: false
	});

let taken = 0;
const shoot = async (label) => {
	const name = `${String(++taken).padStart(2, '0')}-${label.replace(/\W+/g, '-')}`;
	for (const [width, height] of SIZES) {
		await size([width, height]);
		await sleep(2500);
		const { data } = await send('Page.captureScreenshot', { format: 'png' });
		writeFileSync(join(out, `${name}-${width}x${height}.png`), Buffer.from(data, 'base64'));
	}
	await size(SIZES[0]);
	console.log('shot', name);
};

const said = () => run('document.body.innerText.slice(-300).replace(/\\n+/g, " | ")');

try {
	await sleep(1500);
	const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
	socket = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
	await new Promise((open) => (socket.onopen = open));
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(data);
		if (message.method === 'Runtime.exceptionThrown')
			console.log('PAGE', JSON.stringify(message.params).slice(0, 300));
		waiting.get(message.id)?.(message.result ?? message.error);
	};
	await size(SIZES[0]);
	await send('Runtime.enable');
	await send('Page.enable');
	// note every task that holds the page up, to compare builds by
	await send('Page.addScriptToEvaluateOnNewDocument', {
		source: `window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true });`
	});
	await send('Page.navigate', { url: URL_ });
	await sleep(5000);
	await run(
		`[...document.querySelectorAll('button')].find((b) => /hack/i.test(b.innerText))?.click()`
	);
	await sleep(7000);
	if (!jumping) {
		await type('skip');
		await sleep(25000);
		await type('skip tutorial');
		await sleep(20000);
		await type('ghost');
		console.log('in the city:', await said());
	}
	console.log('long tasks while loading (ms):', JSON.stringify(await run('window.__long')));

	for (const step of steps) {
		const [verb, place] = step.split(':');
		if (verb === 'jump') {
			// `jump:edge` is a plaza; `jump:summit:tower` is any other landmark, by its id
			const id = step.slice(5);
			const node = /^(beat|chapter|section|blackout|lesson|breakin):/.test(id)
				? id
				: `city:${id.includes(':') ? id : `plaza:${place}`}`;
			// the admin map: menu, State map, then the landmark's node
			await run(
				`[...document.querySelectorAll('button')].find((b) => /menu/i.test(b.innerText))?.click()`
			);
			await sleep(800);
			await run(
				`[...document.querySelectorAll('button, a')].find((b) => /state map/i.test(b.innerText))?.click()`
			);
			await sleep(1500);
			console.log(
				place,
				'node:',
				await run(`!!document.querySelector('[data-node="${node}"]')`)
			);
			await run(`document.querySelector('[data-node="${node}"]')?.click()`);
			await sleep(Number(process.env.CAPTURE_WAIT ?? 20000));
			await shoot(step.slice(5).replace(/:/g, '-'));
			continue;
		}
		if (verb === 'list') {
			// every node of the admin State map, by id, to pick a `jump:` from
			await run(
				`[...document.querySelectorAll('button')].find((b) => /menu/i.test(b.innerText))?.click()`
			);
			await sleep(800);
			await run(
				`[...document.querySelectorAll('button, a')].find((b) => /state map/i.test(b.innerText))?.click()`
			);
			await sleep(1500);
			console.log(
				await run(
					`[...document.querySelectorAll('[data-node]')].map((n) => n.dataset.node).join(' ')`
				)
			);
			continue;
		}
		if (verb === 'drag') {
			// turn the view by dragging the viewport `dx` right and `dy` down in px, then shoot
			const [dx, dy] = place.split(',').map(Number);
			const at = { x: 800, y: 450, button: 'left', pointerType: 'mouse' };
			await send('Input.dispatchMouseEvent', { type: 'mousePressed', clickCount: 1, ...at });
			for (let i = 1; i <= 10; i++)
				await send('Input.dispatchMouseEvent', {
					type: 'mouseMoved',
					buttons: 1,
					...at,
					x: at.x + (dx * i) / 10,
					y: at.y + (dy * i) / 10
				});
			await send('Input.dispatchMouseEvent', {
				type: 'mouseReleased',
				clickCount: 1,
				...at,
				x: at.x + dx,
				y: at.y + dy
			});
			await sleep(2000);
			await shoot(`drag-${dx}-${dy}`.replace(/-/g, 'm'));
			continue;
		}
		if (verb === 'perf') {
			// frame time over five seconds where you stand: mean and 95th percentile, in ms
			const text = await runAsync(`new Promise((done) => {
				const times = [];
				let last = performance.now();
				const tick = (now) => {
					times.push(now - last);
					last = now;
					if (times.length < 300) requestAnimationFrame(tick);
					else {
						times.sort((a, b) => a - b);
						const mean = times.reduce((a, b) => a + b, 0) / times.length;
						done(JSON.stringify({ mean: +mean.toFixed(2), p95: +times[Math.floor(times.length * 0.95)].toFixed(2) }));
					}
				};
				requestAnimationFrame(tick);
			})`);
			console.log('frame time', place || 'here', text);
			continue;
		}
		if (verb === 'shot' || verb === 'type') {
			if (verb === 'type') await type(place);
			await sleep(4000);
			await shoot(place);
			continue;
		}
		await type('skip puzzle');
		await sleep(8000);
		await type(`run ${place}`);
		console.log(place, '→', await said());
		await sleep(30000);
		if (verb === 'go') await shoot(place);
	}
} finally {
	chrome.kill();
	await sleep(500);
	rmSync(profile, { recursive: true, force: true });
}
