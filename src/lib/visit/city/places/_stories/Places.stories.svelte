<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { createAboutRealm, createContactRealm, createExperienceRealm, createProjectsRealm, createSkillsRealm } from '#lib/visit/city/places/world';

    const { Story } = defineMeta({
        title: 'stage/Places',
        component: StageView,
        args: { gameRig: true, whole: true, time: 0 },
        argTypes: { time: { control: { type: 'range', min: 0, max: 8, step: 0.1 } } }
    });
</script>

<Story name="About" args={{ build: ({ scene, shaders, voxels }) => createAboutRealm(scene, shaders, voxels) }} />
<Story name="Experience" args={{ build: ({ scene, shaders, voxels }) => createExperienceRealm(scene, shaders, voxels) }} />
<Story name="Projects" args={{ build: ({ scene, shaders, voxels }) => createProjectsRealm(scene, shaders, voxels) }} />
<Story name="Skills" args={{ build: ({ scene, shaders, voxels }) => createSkillsRealm(scene, shaders, voxels) }} />
<Story name="Contact" args={{ build: ({ scene, shaders, voxels }) => createContactRealm(scene, shaders, voxels) }} />
