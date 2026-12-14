<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import GraphView from './GraphView.svelte';
	import { ENTITIES, SEED_EDGES } from './graph';
	import type { Health } from './model';

	const healthy = Object.fromEntries(ENTITIES.map((entity) => [entity, 'healthy'])) as Record<
		string,
		Health
	>;
	const none = Object.fromEntries(ENTITIES.map((entity) => [entity, 0]));

	const { Story } = defineMeta({
		title: 'sims/GraphView',
		component: GraphView,
		args: {
			title: 'region a',
			statuses: healthy,
			edges: SEED_EDGES.map(([from, to]) => [from, to] as [string, string]),
			alerts: none,
			differs: new Set<string>(),
			reached: new Set<string>(),
			selected: 'gateway',
			onselect: () => {}
		}
	});
</script>

<Story name="All healthy" />
<Story
	name="A database down"
	args={{
		statuses: { ...healthy, 'payments-db': 'down', 'payments-api': 'degraded' },
		alerts: { ...none, 'payments-db': 3 },
		reached: new Set(['payments-api', 'checkout-api', 'gateway']),
		selected: 'payments-db'
	}}
/>
<Story name="Copies disagree" args={{ differs: new Set(['cache', 'queue']) }} />
