<script lang="ts">
	import { ResumePage } from '$lib/features/resume/ui';
	import { RESUME } from '$lib/content/resume';
	import { enterTerminal } from '$lib/app/enter';

	const { profile } = RESUME;
</script>

<svelte:head>
	<title>{profile.name} · {profile.focus}</title>
	<meta name="description" content="{profile.headline}. {profile.summary}" />
</svelte:head>

<ResumePage resume={RESUME} onenter={enterTerminal} />
