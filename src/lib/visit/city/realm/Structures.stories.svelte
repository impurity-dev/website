<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { showing } from '$lib/engine/stage/plinth';
	import StageView from '$lib/engine/stage/StageView.svelte';
	import { cityStructures } from './Structures.exhibits';

	const { Story } = defineMeta({
		title: 'structures/City',
		component: StageView,
		args: { gameRig: false, whole: true }
	});
</script>

<Story name="Ward: harbour" args={showing(cityStructures, 'ward-harbour')} />
<Story name="Ward: edge" args={showing(cityStructures, 'ward-edge')} />
<Story name="Ward: service-row" args={showing(cityStructures, 'ward-service-row')} />
<Story name="Ward: cache-market" args={showing(cityStructures, 'ward-cache-market')} />
<Story name="Ward: ledger-quarter" args={showing(cityStructures, 'ward-ledger-quarter')} />
<Story name="Ward: canals" args={showing(cityStructures, 'ward-canals')} />
<Story name="Ward: derived-yards" args={showing(cityStructures, 'ward-derived-yards')} />
<Story name="Ward: bridgehead" args={showing(cityStructures, 'ward-bridgehead')} />
<Story name="Ward: tower" args={showing(cityStructures, 'ward-tower')} />
<Story name="Ward: west-bank" args={showing(cityStructures, 'ward-west-bank')} />
<Story name="City: the span bridge" args={showing(cityStructures, 'city-bridge')} />
<Story name="City: the bridge towers" args={showing(cityStructures, 'city-bridge-towers')} />
<Story name="City: the far shore" args={showing(cityStructures, 'city-shore')} />
<Story name="Skyline: processor" args={showing(cityStructures, 'city-giant-processor')} />
<Story name="Skyline: memory" args={showing(cityStructures, 'city-giant-memory')} />
<Story name="Skyline: capacitor" args={showing(cityStructures, 'city-giant-capacitor')} />
<Story name="Skyline: dies" args={showing(cityStructures, 'city-giant-dies')} />
<Story name="Skyline: coil" args={showing(cityStructures, 'city-giant-coil')} />
<Story name="Skyline: transistor" args={showing(cityStructures, 'city-giant-transistor')} />
<Story name="Wall: tower 1" args={showing(cityStructures, 'wall-tower-0')} />
<Story name="Wall: tower 2" args={showing(cityStructures, 'wall-tower-1')} />
<Story name="Wall: tower 3" args={showing(cityStructures, 'wall-tower-2')} />
<Story name="Wall: tower 4" args={showing(cityStructures, 'wall-tower-3')} />
<Story name="Wall: tower 5" args={showing(cityStructures, 'wall-tower-4')} />
<Story name="Wall: tower 6" args={showing(cityStructures, 'wall-tower-5')} />
<Story name="Wall: tower 7" args={showing(cityStructures, 'wall-tower-6')} />
<Story name="Wall: tower 8" args={showing(cityStructures, 'wall-tower-7')} />
<Story name="Wall: tower 9" args={showing(cityStructures, 'wall-tower-8')} />
<Story name="Wall: tower 10" args={showing(cityStructures, 'wall-tower-9')} />
<Story name="Wall: bay 1" args={showing(cityStructures, 'wall-bay-0')} />
<Story name="Wall: bay 2" args={showing(cityStructures, 'wall-bay-1')} />
<Story name="Wall: bay 3" args={showing(cityStructures, 'wall-bay-2')} />
<Story name="Wall: bay 4" args={showing(cityStructures, 'wall-bay-3')} />
<Story name="Wall: bay 5" args={showing(cityStructures, 'wall-bay-4')} />
<Story name="Wall: bay 6" args={showing(cityStructures, 'wall-bay-5')} />
<Story name="Wall: bay 7" args={showing(cityStructures, 'wall-bay-6')} />
<Story name="Wall: bay 8" args={showing(cityStructures, 'wall-bay-7')} />
<Story name="Wall: bay 9" args={showing(cityStructures, 'wall-bay-8')} />
<Story name="Wall: bay 10" args={showing(cityStructures, 'wall-bay-9')} />
<Story name="Wall: bay 11" args={showing(cityStructures, 'wall-bay-10')} />
<Story name="Wall: bay 12" args={showing(cityStructures, 'wall-bay-11')} />
<Story name="Wall: bay 13" args={showing(cityStructures, 'wall-bay-12')} />
<Story name="Wall: bay 14" args={showing(cityStructures, 'wall-bay-13')} />
<Story name="Wall: bay 15" args={showing(cityStructures, 'wall-bay-14')} />
<Story name="Wall: bay 16" args={showing(cityStructures, 'wall-bay-15')} />
<Story name="Wall: bay 17" args={showing(cityStructures, 'wall-bay-16')} />
<Story name="Wall: bay 18" args={showing(cityStructures, 'wall-bay-17')} />
<Story name="Wall: bay 19" args={showing(cityStructures, 'wall-bay-18')} />
<Story name="Wall: bay 20" args={showing(cityStructures, 'wall-bay-19')} />
<Story name="Wall: bay 21" args={showing(cityStructures, 'wall-bay-20')} />
<Story name="Wall: bay 22" args={showing(cityStructures, 'wall-bay-21')} />
<Story name="Wall: bay 23" args={showing(cityStructures, 'wall-bay-22')} />
<Story name="Wall: bay 24" args={showing(cityStructures, 'wall-bay-23')} />
<Story name="Wall: bay 25" args={showing(cityStructures, 'wall-bay-24')} />
<Story name="Wall: bay 26" args={showing(cityStructures, 'wall-bay-25')} />
<Story name="Wall: bay 27" args={showing(cityStructures, 'wall-bay-26')} />
<Story name="Wall: bay 28" args={showing(cityStructures, 'wall-bay-27')} />
<Story name="Wall: bay 29" args={showing(cityStructures, 'wall-bay-28')} />
<Story name="Wall: bay 30" args={showing(cityStructures, 'wall-bay-29')} />
<Story name="Wall: bay 31" args={showing(cityStructures, 'wall-bay-30')} />
<Story name="Wall: bay 32" args={showing(cityStructures, 'wall-bay-31')} />
<Story name="Wall: bay 33" args={showing(cityStructures, 'wall-bay-32')} />
<Story name="Wall: bay 34" args={showing(cityStructures, 'wall-bay-33')} />
<Story name="Wall: bay 35" args={showing(cityStructures, 'wall-bay-34')} />
<Story name="Wall: bay 36" args={showing(cityStructures, 'wall-bay-35')} />
<Story name="Wall: bay 37" args={showing(cityStructures, 'wall-bay-36')} />
<Story name="Wall: bay 38" args={showing(cityStructures, 'wall-bay-37')} />
<Story name="Wall: bay 39" args={showing(cityStructures, 'wall-bay-38')} />
<Story name="Wall: bay 40" args={showing(cityStructures, 'wall-bay-39')} />
<Story name="Wall: bay 41" args={showing(cityStructures, 'wall-bay-40')} />
<Story name="Wall: bay 42" args={showing(cityStructures, 'wall-bay-41')} />
<Story name="Wall: bay 43" args={showing(cityStructures, 'wall-bay-42')} />
<Story name="Wall: bay 44" args={showing(cityStructures, 'wall-bay-43')} />
<Story name="Wall: bay 45" args={showing(cityStructures, 'wall-bay-44')} />
<Story name="Wall: bay 46" args={showing(cityStructures, 'wall-bay-45')} />
<Story name="Wall: bay 47" args={showing(cityStructures, 'wall-bay-46')} />
<Story name="Wall: bay 48" args={showing(cityStructures, 'wall-bay-47')} />
<Story name="Wall: bay 49" args={showing(cityStructures, 'wall-bay-48')} />
<Story name="Wall: bay 50" args={showing(cityStructures, 'wall-bay-49')} />
<Story name="Wall: bay 51" args={showing(cityStructures, 'wall-bay-50')} />
<Story name="Wall: bay 52" args={showing(cityStructures, 'wall-bay-51')} />
<Story name="Wall: bay 53" args={showing(cityStructures, 'wall-bay-52')} />
<Story name="Wall: bay 54" args={showing(cityStructures, 'wall-bay-53')} />
<Story name="Wall: bay 55" args={showing(cityStructures, 'wall-bay-54')} />
<Story name="Wall: bay 56" args={showing(cityStructures, 'wall-bay-55')} />
<Story name="Wall: bay 57" args={showing(cityStructures, 'wall-bay-56')} />
<Story name="Wall: bay 58" args={showing(cityStructures, 'wall-bay-57')} />
<Story name="Wall: bay 59" args={showing(cityStructures, 'wall-bay-58')} />
<Story name="Wall: bay 60" args={showing(cityStructures, 'wall-bay-59')} />
<Story name="Wall: bay 61" args={showing(cityStructures, 'wall-bay-60')} />
<Story name="Wall: bay 62" args={showing(cityStructures, 'wall-bay-61')} />
<Story name="Wall: bay 63" args={showing(cityStructures, 'wall-bay-62')} />
<Story name="Wall: bay 64" args={showing(cityStructures, 'wall-bay-63')} />
<Story name="Wall: bay 65" args={showing(cityStructures, 'wall-bay-64')} />
<Story name="Wall: bay 66" args={showing(cityStructures, 'wall-bay-65')} />
<Story name="Wall: bay 67" args={showing(cityStructures, 'wall-bay-66')} />
<Story name="Wall: bay 68" args={showing(cityStructures, 'wall-bay-67')} />
<Story name="Wall: bay 69" args={showing(cityStructures, 'wall-bay-68')} />
<Story name="Wall: bay 70" args={showing(cityStructures, 'wall-bay-69')} />
<Story name="Wall: bay 71" args={showing(cityStructures, 'wall-bay-70')} />
<Story name="Wall: bay 72" args={showing(cityStructures, 'wall-bay-71')} />
<Story name="Wall: bay 73" args={showing(cityStructures, 'wall-bay-72')} />
<Story name="Wall: bay 74" args={showing(cityStructures, 'wall-bay-73')} />
<Story name="Wall: bay 75" args={showing(cityStructures, 'wall-bay-74')} />
<Story name="Wall: bay 76" args={showing(cityStructures, 'wall-bay-75')} />
<Story name="Wall: bay 77" args={showing(cityStructures, 'wall-bay-76')} />
<Story name="Wall: bay 78" args={showing(cityStructures, 'wall-bay-77')} />
<Story name="Wall: bay 79" args={showing(cityStructures, 'wall-bay-78')} />
<Story name="Wall: bay 80" args={showing(cityStructures, 'wall-bay-79')} />
<Story name="Wall: bay 81" args={showing(cityStructures, 'wall-bay-80')} />
<Story name="Wall: bay 82" args={showing(cityStructures, 'wall-bay-81')} />
<Story name="Wall: bay 83" args={showing(cityStructures, 'wall-bay-82')} />
<Story name="Wall: bay 84" args={showing(cityStructures, 'wall-bay-83')} />
<Story name="Lattice: edge" args={showing(cityStructures, 'lattice-edge')} />
<Story name="Lattice: tower" args={showing(cityStructures, 'lattice-tower')} />
<Story name="Lattice: service-row" args={showing(cityStructures, 'lattice-service-row')} />
<Story name="Lattice: cache-market" args={showing(cityStructures, 'lattice-cache-market')} />
<Story name="Lattice: ledger-quarter" args={showing(cityStructures, 'lattice-ledger-quarter')} />
<Story name="Lattice: canals" args={showing(cityStructures, 'lattice-canals')} />
<Story name="Lattice: derived-yards" args={showing(cityStructures, 'lattice-derived-yards')} />
<Story name="Lattice: bridgehead" args={showing(cityStructures, 'lattice-bridgehead')} />
<Story name="Lattice: the colossi" args={showing(cityStructures, 'lattice-colossi')} />
<Story name="Lattice: the doors" args={showing(cityStructures, 'lattice-portals')} />
<Story name="Pods" args={showing(cityStructures, 'pods')} />
