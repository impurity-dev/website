/**
 * The soundtrack as WAV files, a stage each, to listen to and to compare levels by. Renders in a
 * headless Chrome (Playwright's `chrome-headless-shell`, muted) through its own Vite server.
 *
 *   node scripts/render-audio.mjs <outdir> [name...]
 *
 * A name picks the stages whose names hold it (`breakin`, `chase`); none renders them all.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const [outdir, ...asked] = process.argv.slice(2);
if (!outdir) {
	console.error('usage: node scripts/render-audio.mjs <outdir> [name...]');
	process.exit(1);
}
const out = resolve(outdir);
mkdirSync(out, { recursive: true });
const PORT = 9334;

// Vite serves only what the app needs; the page's half of this script is one folder more
const server = await createServer({
	server: { port: 5199, fs: { allow: ['scripts'] } },
	logLevel: 'error'
});
await server.listen();
const url = server.resolvedUrls.local[0];

const cache = join(homedir(), '.cache/ms-playwright');
const shell = readdirSync(cache)
	.filter((d) => d.startsWith('chromium_headless_shell-'))
	.sort()
	.at(-1);
const inner = readdirSync(join(cache, shell)).find((d) => d.startsWith('chrome-'));
const chrome = spawn(
	join(cache, shell, inner, 'chrome-headless-shell'),
	[
		`--remote-debugging-port=${PORT}`,
		'--mute-audio',
		`--user-data-dir=${join(out, '.profile')}`,
		'about:blank'
	],
	{ stdio: 'ignore' }
);

try {
	await new Promise((done) => setTimeout(done, 1500));
	const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
	const socket = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
	await new Promise((open) => (socket.onopen = open));
	let id = 0;
	const waiting = new Map();
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(data);
		waiting.get(message.id)?.(message.result ?? message.error);
	};
	const send = (method, params = {}) =>
		new Promise((done) => {
			waiting.set(++id, done);
			socket.send(JSON.stringify({ id, method, params }));
		});
	const run = async (expression) => {
		const { result, exceptionDetails } = await send('Runtime.evaluate', {
			expression,
			returnByValue: true,
			awaitPromise: true
		});
		if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
		return result.value;
	};

	await send('Page.enable');
	// the plain résumé: the site's own origin, with nothing of the game running in it
	await send('Page.navigate', { url: `${url}resume` });
	await new Promise((done) => setTimeout(done, 4000));
	const names = await run(
		`import('/scripts/audition-page.js').then((m) => m.STAGES.map((s) => s.name))`
	);
	for (const name of names.filter((n) => !asked.length || asked.some((a) => n.includes(a)))) {
		const { data, peak, rms } = await run(
			`import('/scripts/audition-page.js').then((m) => m.audition('${name}'))`
		);
		writeFileSync(join(out, `${name}.wav`), Buffer.from(data, 'base64'));
		console.log(name.padEnd(16), 'rms', rms.toFixed(3), 'peak', peak.toFixed(3));
	}
} finally {
	chrome.kill();
	await server.close();
}
process.exit(0);
