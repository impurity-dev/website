<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import Blackout from './Blackout.svelte';
	import { blackout } from './game';
	import type { RewardId } from '$lib/kit/rewards';

	const ALL: RewardId[] = ['objective', 'lens', 'map', 'kit', 'line'];

	/** The fight is one for the whole page: start it again from the door, holding `held`. */
	const from = (held: RewardId[], to?: number | 'review') => () => {
		blackout.close();
		blackout.enter(held);
		if (to !== undefined) blackout.jump(to);
	};

	const ask = () => Promise.resolve({ ok: true });

	const { Story } = defineMeta({
		title: 'visit/blackout/Blackout',
		component: Blackout,
		args: {
			onleave: () => {},
			commands: {
				dispatch: (command: string) => void command,
				ask
			} as never
		}
	});
</script>

<Story name="At the door, empty-handed" beforeEach={from([])} />
<Story name="At the door, everything held" beforeEach={from(ALL)} />
<Story name="Briefing" beforeEach={from(ALL, 0)} />
<Story name="Review" beforeEach={from(ALL, 'review')} />
