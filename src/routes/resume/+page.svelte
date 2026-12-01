<script lang="ts">
	import ResumePage from '$lib/components/resume/ResumePage.svelte';
	import { RESUME } from '$lib/world/resume';

	const { profile } = RESUME;
</script>

<svelte:head>
	<title>{profile.name} · {profile.focus}</title>
	<meta name="description" content="{profile.headline}. {profile.summary}" />
</svelte:head>

<ResumePage resume={RESUME} />
