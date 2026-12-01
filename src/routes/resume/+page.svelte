<script lang="ts">
	import ResumePage from '$lib/features/resume/ResumePage.svelte';
	import { RESUME } from '$lib/content/resume';

	const { profile } = RESUME;
</script>

<svelte:head>
	<title>{profile.name} · {profile.focus}</title>
	<meta name="description" content="{profile.headline}. {profile.summary}" />
</svelte:head>

<ResumePage resume={RESUME} />
