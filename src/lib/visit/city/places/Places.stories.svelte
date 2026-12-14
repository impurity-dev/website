<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import {
		createAboutRealm,
		createContactRealm,
		createExperienceRealm,
		createProjectsRealm,
		createSkillsRealm
	} from './world';

	const { Story } = defineMeta({
		title: 'stage/Places',
		component: StageView,
		args: { gameRig: true, whole: true, time: 0 },
		argTypes: { time: { control: { type: 'range', min: 0, max: 8, step: 0.1 } } }
	});
</script>

<Story name="About" args={{ build: ({ scene, shaders }) => createAboutRealm(scene, shaders) }} />
<Story
	name="Experience"
	args={{ build: ({ scene, shaders }) => createExperienceRealm(scene, shaders) }}
/>
<Story
	name="Projects"
	args={{ build: ({ scene, shaders }) => createProjectsRealm(scene, shaders) }}
/>
<Story name="Skills" args={{ build: ({ scene, shaders }) => createSkillsRealm(scene, shaders) }} />
<Story
	name="Contact"
	args={{ build: ({ scene, shaders }) => createContactRealm(scene, shaders) }}
/>
