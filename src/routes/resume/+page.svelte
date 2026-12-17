<script lang="ts">
	import { ResumePage } from '#lib/resume/ui';
	import { RESUME } from '#lib/content/resume';
	import { enterTerminal } from '#lib/app/enter';
	import { Settings } from '#lib/core/settings';

	const { profile } = RESUME;
	const settings = new Settings();
</script>

<svelte:head>
	<title>{profile.name} · {profile.focus}</title>
	<meta name="description" content="{profile.headline}. {profile.summary}" />
</svelte:head>

<ResumePage {settings} resume={RESUME} onenter={enterTerminal} />
