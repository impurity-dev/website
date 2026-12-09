/**
 * The wrist deck: whether it is held up and which page is on it, and what has been said over the
 * channel, which it keeps. A machine (`lowered`, `talk`, `menu`); knows nothing of the buses.
 */
import { writable } from 'svelte/store';
import { Machine } from '$lib/core/machine';

export type WristPage = 'talk' | 'menu';
export type WristState = 'lowered' | WristPage;

type Input = { type: 'look'; page: WristPage } | { type: 'away' };

export type WristLine = {
	/** Which message of the channel it is, so one is kept once. */
	serial: number;
	who: string;
	name: string;
	text: string;
};

export type WristSnapshot = { state: WristState; lines: readonly WristLine[] };

/** How much of the channel is kept. */
export const KEPT = 6;

export class WristDeck {
	private readonly machine: Machine<WristState, Input>;
	private lines: WristLine[] = [];
	private readonly store = writable<WristSnapshot>({ state: 'lowered', lines: [] });
	readonly subscribe = this.store.subscribe;

	constructor() {
		const look = ({ page }: { page: WristPage }) => page;
		this.machine = new Machine<WristState, Input>({
			id: 'wrist',
			initial: 'lowered',
			states: {
				lowered: { to: ['talk', 'menu'], on: { look } },
				talk: { to: ['menu', 'lowered'], on: { look, away: () => 'lowered' } },
				menu: { to: ['talk', 'lowered'], on: { look, away: () => 'lowered' } }
			}
		});
		this.machine.start();
		this.machine.onChange(() => this.publish());
	}

	get state() {
		return this.machine.state;
	}

	get raised() {
		return !this.machine.is('lowered');
	}

	look = (page: WristPage = 'talk') => void this.machine.send({ type: 'look', page });

	away = () => void this.machine.send({ type: 'away' });

	hear = (line: WristLine) => {
		const last = this.lines.at(-1);
		if (last?.serial === line.serial && last.text === line.text) return;
		this.lines = [...this.lines, line].slice(-KEPT);
		this.publish();
	};

	/** A new visit: down, and nothing heard. */
	reset = () => {
		this.away();
		this.lines = [];
		this.publish();
	};

	private publish = () => this.store.set({ state: this.machine.state, lines: this.lines });
}
