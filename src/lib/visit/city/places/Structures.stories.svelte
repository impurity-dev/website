<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { placeStructures } from './Structures.exhibits';

	const { Story } = defineMeta({
		title: 'structures/Places',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="About: scenery" args={showing(placeStructures, 'place-about-scenery')} />
<Story name="About: about/profile.txt" args={showing(placeStructures, 'place-about-prop-0')} />
<Story
	name="About: about/distributed-systems.md"
	args={showing(placeStructures, 'place-about-prop-1')}
/>
<Story name="About: about/expertise.txt" args={showing(placeStructures, 'place-about-prop-2')} />
<Story name="About: about/education.txt" args={showing(placeStructures, 'place-about-prop-3')} />
<Story
	name="About: about/certifications.txt"
	args={showing(placeStructures, 'place-about-prop-4')}
/>
<Story name="About: about/publications.txt" args={showing(placeStructures, 'place-about-prop-5')} />
<Story name="About: about/awards.txt" args={showing(placeStructures, 'place-about-prop-6')} />
<Story name="Experience: scenery" args={showing(placeStructures, 'place-experience-scenery')} />
<Story
	name="Experience: experience/oracle"
	args={showing(placeStructures, 'place-experience-prop-0')}
/>
<Story
	name="Experience: experience/liberty-mutual"
	args={showing(placeStructures, 'place-experience-prop-1')}
/>
<Story
	name="Experience: experience/liberty-mutual-2021"
	args={showing(placeStructures, 'place-experience-prop-2')}
/>
<Story
	name="Experience: experience/liberty-mutual-2018"
	args={showing(placeStructures, 'place-experience-prop-3')}
/>
<Story
	name="Experience: experience/unh-interoperability-lab"
	args={showing(placeStructures, 'place-experience-prop-4')}
/>
<Story
	name="Experience: experience/README.txt"
	args={showing(placeStructures, 'place-experience-prop-5')}
/>
<Story
	name="Experience: oracle/role.txt"
	args={showing(placeStructures, 'place-experience-prop-6')}
/>
<Story
	name="Experience: oracle/highlights.log"
	args={showing(placeStructures, 'place-experience-prop-7')}
/>
<Story
	name="Experience: oracle/details.log"
	args={showing(placeStructures, 'place-experience-prop-8')}
/>
<Story
	name="Experience: liberty-mutual/role.txt"
	args={showing(placeStructures, 'place-experience-prop-9')}
/>
<Story
	name="Experience: liberty-mutual/highlights.log"
	args={showing(placeStructures, 'place-experience-prop-10')}
/>
<Story
	name="Experience: liberty-mutual/details.log"
	args={showing(placeStructures, 'place-experience-prop-11')}
/>
<Story
	name="Experience: liberty-mutual-2021/role.txt"
	args={showing(placeStructures, 'place-experience-prop-12')}
/>
<Story
	name="Experience: liberty-mutual-2021/highlights.log"
	args={showing(placeStructures, 'place-experience-prop-13')}
/>
<Story
	name="Experience: liberty-mutual-2021/details.log"
	args={showing(placeStructures, 'place-experience-prop-14')}
/>
<Story
	name="Experience: liberty-mutual-2018/role.txt"
	args={showing(placeStructures, 'place-experience-prop-15')}
/>
<Story
	name="Experience: liberty-mutual-2018/highlights.log"
	args={showing(placeStructures, 'place-experience-prop-16')}
/>
<Story
	name="Experience: liberty-mutual-2018/details.log"
	args={showing(placeStructures, 'place-experience-prop-17')}
/>
<Story
	name="Experience: unh-interoperability-lab/role.txt"
	args={showing(placeStructures, 'place-experience-prop-18')}
/>
<Story
	name="Experience: unh-interoperability-lab/highlights.log"
	args={showing(placeStructures, 'place-experience-prop-19')}
/>
<Story
	name="Experience: unh-interoperability-lab/details.log"
	args={showing(placeStructures, 'place-experience-prop-20')}
/>
<Story
	name="Experience: unh-interoperability-lab/.trace"
	args={showing(placeStructures, 'place-experience-prop-21')}
/>
<Story
	name="Experience: experience/.note"
	args={showing(placeStructures, 'place-experience-prop-22')}
/>
<Story name="Projects: scenery" args={showing(placeStructures, 'place-projects-scenery')} />
<Story
	name="Projects: projects/ops-knowledge-graph"
	args={showing(placeStructures, 'place-projects-prop-0')}
/>
<Story
	name="Projects: ops-knowledge-graph/README.md"
	args={showing(placeStructures, 'place-projects-prop-1')}
/>
<Story
	name="Projects: ops-knowledge-graph/stack.txt"
	args={showing(placeStructures, 'place-projects-prop-2')}
/>
<Story
	name="Projects: projects/execution-harness"
	args={showing(placeStructures, 'place-projects-prop-3')}
/>
<Story
	name="Projects: execution-harness/README.md"
	args={showing(placeStructures, 'place-projects-prop-4')}
/>
<Story
	name="Projects: execution-harness/stack.txt"
	args={showing(placeStructures, 'place-projects-prop-5')}
/>
<Story
	name="Projects: projects/cdk-platform-libs"
	args={showing(placeStructures, 'place-projects-prop-6')}
/>
<Story
	name="Projects: cdk-platform-libs/README.md"
	args={showing(placeStructures, 'place-projects-prop-7')}
/>
<Story
	name="Projects: cdk-platform-libs/stack.txt"
	args={showing(placeStructures, 'place-projects-prop-8')}
/>
<Story
	name="Projects: projects/site-re-architecture"
	args={showing(placeStructures, 'place-projects-prop-9')}
/>
<Story
	name="Projects: site-re-architecture/README.md"
	args={showing(placeStructures, 'place-projects-prop-10')}
/>
<Story
	name="Projects: site-re-architecture/stack.txt"
	args={showing(placeStructures, 'place-projects-prop-11')}
/>
<Story name="Skills: scenery" args={showing(placeStructures, 'place-skills-scenery')} />
<Story
	name="Skills: skills/distributed.txt"
	args={showing(placeStructures, 'place-skills-prop-0')}
/>
<Story
	name="Skills: skills/cloud-infra.txt"
	args={showing(placeStructures, 'place-skills-prop-1')}
/>
<Story
	name="Skills: skills/reliability.txt"
	args={showing(placeStructures, 'place-skills-prop-2')}
/>
<Story
	name="Skills: skills/ai-systems.txt"
	args={showing(placeStructures, 'place-skills-prop-3')}
/>
<Story
	name="Skills: skills/platform-devex.txt"
	args={showing(placeStructures, 'place-skills-prop-4')}
/>
<Story name="Skills: skills/security.txt" args={showing(placeStructures, 'place-skills-prop-5')} />
<Story name="Skills: skills/languages.txt" args={showing(placeStructures, 'place-skills-prop-6')} />
<Story
	name="Skills: skills/frameworks.txt"
	args={showing(placeStructures, 'place-skills-prop-7')}
/>
<Story name="Skills: skills/tools.txt" args={showing(placeStructures, 'place-skills-prop-8')} />
<Story name="Contact: scenery" args={showing(placeStructures, 'place-contact-scenery')} />
<Story
	name="Contact: contact/linkedin.url"
	args={showing(placeStructures, 'place-contact-prop-0')}
/>
<Story
	name="Construct: ontology graph"
	args={showing(placeStructures, 'construct-ontology graph')}
/>
<Story name="Construct: replay gimbal" args={showing(placeStructures, 'construct-replay gimbal')} />
<Story
	name="Construct: construct stack"
	args={showing(placeStructures, 'construct-construct stack')}
/>
<Story name="Construct: rebuild" args={showing(placeStructures, 'construct-rebuild')} />
<Story name="Construct: service globe" args={showing(placeStructures, 'construct-service globe')} />
<Story name="Landmark: test rig" args={showing(placeStructures, 'landmark-test rig')} />
<Story name="Landmark: component wall" args={showing(placeStructures, 'landmark-component wall')} />
<Story
	name="Landmark: broken monolith"
	args={showing(placeStructures, 'landmark-broken monolith')}
/>
<Story
	name="Landmark: knowledge lattice"
	args={showing(placeStructures, 'landmark-knowledge lattice')}
/>
