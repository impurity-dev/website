/**
 * Bugs planted to prove the tests can fail: each must turn at least one test red. `find`
 * has to occur exactly once in `file`, so a change to the code it names shows up here.
 */
export const MUTATIONS = [
	{
		name: 'the signs’ picture is too short for them all, so the last are set down off it and show no words',
		file: 'src/lib/engine/effects/neon.ts',
		find: 'export const ATLAS = { width: 2048, height: 3072 } as const;',
		replace: 'export const ATLAS = { width: 2048, height: 2048 } as const;',
		tests: ['src/lib/visit/street/street.test']
	},
	{
		name: 'a third strike does not lose the end fight of a place',
		file: 'src/lib/visit/city/places/place-hunt.ts',
		find: "return ++this.strikes >= FIGHT.strikes ? 'lost' : to;",
		replace: "return ++this.strikes >= FIGHT.strikes + 99 ? 'lost' : to;",
		tests: ['src/lib/visit/city/places/place-hunt.test']
	},
	{
		name: 'the Archive is real all the way to its core: the flood takes nothing',
		file: 'src/lib/visit/city/places/material.ts',
		find: "flood < 0.35 ? 'real' : flood < 0.7 ? 'corrupted' : 'grown';",
		replace: "'real';",
		tests: ['src/lib/visit/city/places/material.test']
	},
	{
		name: 'a drone’s limbs, folded, hang out past the rim of its face',
		file: 'src/lib/engine/voxels/maw.ts',
		find: 'export const LIMB = { count: 6, length: 9, folded: 0.3 } as const;',
		replace: 'export const LIMB = { count: 6, length: 9, folded: 0.9 } as const;',
		tests: ['src/lib/engine/voxels/maw.test']
	},
	{
		name: 'a drone’s beam can go out between beats',
		file: 'src/lib/kit/watcher/horror.ts',
		find: '0.45 + 0.55 * heartbeat(',
		replace: '0 + 1 * heartbeat(',
		tests: ['src/lib/kit/watcher/drones.test']
	},
	{
		name: 'a drone never stops on its round to look at you',
		file: 'src/lib/kit/watcher/horror.ts',
		find: 'time: cycle * run + Math.min(phase, run),',
		replace: 'time: clock,',
		tests: ['src/lib/kit/watcher/drones.test']
	},
	{
		name: 'the causeway’s wave goes on after its quick-time event is over',
		file: 'src/lib/visit/later/told.ts',
		find: '\twave: 4,',
		replace: '\twave: 9,',
		tests: ['src/lib/visit/later/told.test']
	},
	{
		name: 'a drone dives right into the visitor’s eyes',
		file: 'src/lib/visit/later/told.ts',
		find: 'mix(34 + i * 6, 7, dive), mix(side, side * 0.3, dive), mix(34, 2, dive)',
		replace: 'mix(34 + i * 6, 0, dive), mix(side, 0, dive), mix(34, 0, dive)',
		tests: ['src/lib/visit/later/told.test']
	},
	{
		name: 'the arcade’s gallery hangs down into the eyes’ band, where the routes would run',
		file: 'src/lib/visit/arcade/room/structure.ts',
		find: 'low: 9,',
		replace: 'low: 5,',
		tests: ['src/lib/visit/arcade/room/structure.test']
	},
	{
		name: 'the claw reaches down through the floor of its case',
		file: 'src/lib/visit/arcade/motion.ts',
		find: 'y: at(CLAW.rail - 1.2, CLAW.floor, down),',
		replace: 'y: at(CLAW.rail - 1.2, CLAW.floor - 3, down),',
		tests: ['src/lib/visit/arcade/motion.test']
	},
	{
		name: 'a kart lap commits with one kart across the line instead of a quorum',
		file: 'src/lib/visit/arcade/cabinets/track.ts',
		find: 'export const COMMIT = 3;',
		replace: 'export const COMMIT = 1;',
		tests: ['src/lib/visit/arcade/cabinets/track.test']
	},
	{
		name: 'a kart that never leaves the leader’s side commits laps from the cut-off minority',
		file: 'src/lib/visit/arcade/cabinets/track.ts',
		find: 'const crew = this.karts.filter((k) => k.alive && k.side === side);\n\t\tif (crew.length < COMMIT) return;',
		replace:
			'const crew = this.karts.filter((k) => k.alive);\n\t\tif (crew.length < COMMIT) return;',
		tests: ['src/lib/visit/arcade/cabinets/track.test']
	},
	{
		name: 'cd .. from the résumé page never offers the way back to the landing page',
		file: 'src/lib/resume/resume-commands.ts',
		find: 'args.length === 1 && /^\\.\\.\\/?$/.test(args[0]) && state.dir === OWNER_HOME',
		replace: 'false',
		tests: ['src/lib/resume/resume-commands.test']
	},
	{
		name: 'the hack command on the landing page chooses the résumé card',
		file: 'src/lib/app/screens/chooser/chooser-commands.ts',
		find: "pick('hack', 'hack', 'explore the résumé as a terminal world')",
		replace: "pick('hack', 'plain', 'explore the résumé as a terminal world')",
		tests: ['src/lib/app/screens/chooser/chooser-commands.test']
	},
	{
		name: 'the Watcher jeers at every hit, however close together',
		file: 'src/lib/visit/story/story.ts',
		find: 'if (this.sinceJeer < JEER_GAP) return;',
		replace: '',
		tests: ['src/lib/visit/story/story.test']
	},
	{
		name: 'the Watcher never counters the crew',
		file: 'src/lib/visit/story/story.ts',
		find: 'this.elapsed >= due.at',
		replace: 'false',
		tests: ['src/lib/visit/story/story.test']
	},
	{
		name: 'WINSLOW never comes apart',
		file: 'src/lib/visit/story/emotions.ts',
		find: 'Math.min(1, typed / length)',
		replace: '0',
		tests: ['src/lib/visit/story/transmission']
	},
	{
		name: 'a transmission never swipes away',
		file: 'src/lib/visit/story/transmission.ts',
		find: "if (this.age >= this.hold) return 'leaving';",
		replace: 'if (this.age >= this.hold) return;',
		tests: ['src/lib/visit/story/transmission']
	},
	{
		name: 'a face never blinks',
		file: 'src/lib/kit/face/gaze.ts',
		find: 'blink: this.blinking > 0 ? 0.08 : 1,',
		replace: 'blink: 1,',
		tests: ['src/lib/kit/face']
	},
	{
		name: 'the ripples never fade',
		file: 'src/lib/kit/hexfield/ripples.ts',
		find: 'if (age < 0 || age >= LIFE) continue;',
		replace: 'if (age < 0) continue;',
		tests: ['src/lib/kit/hexfield']
	},
	{
		name: 'the lattice grows nothing between the wards',
		file: 'src/lib/visit/city/metropolis/skyline/spires.ts',
		find: 'neighbours(ward, false).forEach',
		replace: '[].forEach',
		tests: [
			'src/lib/visit/city/metropolis/metropolis',
			'src/lib/visit/city/metropolis/wards/towns'
		]
	},
	{
		name: 'a pod is lit in a failure-domain blue again',
		file: 'src/lib/engine/shaders/wgsl/pods.fragment.wgsl',
		find: 'return WARM_WHITE;',
		replace: 'return vec3<f32>(0.1, 0.62, 1.0);',
		tests: ['src/lib/engine/shaders/palette']
	},
	{
		name: 'the Yards have no cranes',
		file: 'src/lib/visit/city/metropolis/wards/yard-town.ts',
		find: '\tcranes(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the Yards have no containers',
		file: 'src/lib/visit/city/metropolis/wards/yard-town.ts',
		find: '\tstacks(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'Bridgehead has no pylons',
		file: 'src/lib/visit/city/metropolis/wards/bridge-town.ts',
		find: '\tpylons(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the pylons close on the bridge',
		file: 'src/lib/visit/city/metropolis/wards/bridge-town.ts',
		find: 'half: 16, top',
		replace: 'half: 0, top',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the tower stands over the eye',
		file: 'src/lib/visit/city/metropolis/wards/tower-town.ts',
		find: 'back: 6, half: 27',
		replace: 'back: -6, half: 27',
		tests: [
			'src/lib/visit/city/metropolis/wards/towns',
			'src/lib/visit/city/metropolis/metropolis'
		]
	},
	{
		name: 'the tower is dressed finely all the way up',
		file: 'src/lib/visit/city/metropolis/wards/tower-town.ts',
		find: '(i ? farBuilding : building)',
		replace: '(building)',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the West Region is lit in neon',
		file: 'src/lib/visit/city/metropolis/wards/west-town.ts',
		find: 'style: { ...styleOf(random, hall.storeys), neon: false,',
		replace: 'style: { ...styleOf(random, hall.storeys), neon: true,',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the channels are decked over',
		file: 'src/lib/visit/city/metropolis/wards/canal-town.ts',
		find: 's1: i ? w.s1 : 12',
		replace: 's1: 12',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'nothing crosses the channels',
		file: 'src/lib/visit/city/metropolis/wards/canal-town.ts',
		find: '	bridges(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'Ledger Quarter’s bays hang on nothing',
		file: 'src/lib/visit/city/metropolis/wards/ledger-town.ts',
		find: '	brackets(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the archive is one blank face',
		file: 'src/lib/visit/city/metropolis/wards/ledger-town.ts',
		find: '	courses(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the archive stands over its bays',
		file: 'src/lib/visit/city/metropolis/wards/ledger-town.ts',
		find: "front: bayFront('ledger-quarter'),",
		replace: "front: bayFront('ledger-quarter') - 20,",
		tests: ['src/lib/visit/city/metropolis/wards/towns', 'src/lib/visit/city/metropolis/nav']
	},
	{
		name: 'a hop walked back is not turned about',
		file: 'src/lib/kit/waypoints/legs.ts',
		find: '[...legs].reverse().map((leg) => ({ kind: leg.kind, points: [...leg.points].reverse() }));',
		replace: '[...legs].map((leg) => ({ kind: leg.kind, points: [...leg.points] }));',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'the mesh searches for the longest way',
		file: 'src/lib/kit/waypoints/nav-mesh.ts',
		find: 'const here = queue.shift()!;',
		replace: 'const here = queue.pop()!;',
		tests: [
			'src/lib/kit/waypoints',
			'src/lib/visit/city/metropolis/avatar',
			'src/lib/visit/city/metropolis/nav'
		]
	},
	{
		name: 'a waypoint passed on the way is not announced',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: "announce('passed', passed);",
		replace: '',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'the visitor does not go on along the next hop',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: "this.machine.send({ type: 'pass', into: along(hop.from, hop.to) });",
		replace: '',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'a way asked for by its waypoints is walked by the fewest hops instead',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: 'const stops = [this.standingAt, ...via, goal];',
		replace: 'const stops = [this.standingAt, goal];',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/street/waypoints']
	},
	{
		name: 'hurrying changes nothing: the rate is ignored',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: 'const speed = (riding ? speeds.ride : this.runs ? speeds.run : speeds.walk) * this.rate;',
		replace: 'const speed = riding ? speeds.ride : this.runs ? speeds.run : speeds.walk;',
		tests: ['src/lib/kit/waypoints']
	},
	{
		name: 'a run of the chase starts from wherever you stood, not where it begins',
		file: 'src/lib/app/world/character-controller.ts',
		find: 'else if (from && feet.node !== from) this.putAt(ground, from);',
		replace: '',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'the way round the end of the arcade’s row goes straight through it',
		file: 'src/lib/visit/arcade/room/room.ts',
		find: "{ from: 'claw', to: 'booth', via: [[12, 0, 36]] },",
		replace: "{ from: 'row', to: 'booth' },",
		tests: ['src/lib/visit/arcade/waypoints']
	},
	{
		name: 'a crouch lets go of the head all at once',
		file: 'src/lib/engine/cameras/gesture.ts',
		find: "release: () => (name === 'crouch' ? 'rising' : undefined),",
		replace: "release: () => (name === 'crouch' ? 'still' : undefined),",
		tests: ['src/lib/engine/cameras/gesture']
	},
	{
		name: 'a gesture cannot be interrupted by another',
		file: 'src/lib/engine/cameras/gesture.ts',
		find: 'act: (e) => e.gesture,',
		replace: "act: (e) => (name === 'still' ? e.gesture : undefined),",
		tests: ['src/lib/engine/cameras/gesture']
	},
	{
		name: 'ls no longer looks round',
		file: 'src/lib/app/world/cues.ts',
		find: "cue({ on: 'shell.pinged', gesture: () => 'sweep' }),",
		replace: '',
		tests: ['src/lib/app/world/cues']
	},
	{
		name: 'what is seen no longer jolts the head',
		file: 'src/lib/app/world/cues.ts',
		find: "what === 'seen' || what === 'scare'",
		replace: "what === 'never'",
		tests: ['src/lib/app/world/cues']
	},
	{
		name: 'Service Row’s bays hang on nothing',
		file: 'src/lib/visit/city/metropolis/wards/service-town.ts',
		find: '	brackets(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'Service Row’s gantry goes nowhere',
		file: 'src/lib/visit/city/metropolis/wards/service-town.ts',
		find: '	gantry(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'Service Row’s stack stands over its bays',
		file: 'src/lib/visit/city/metropolis/wards/service-town.ts',
		find: "front: bayFront('service-row'),",
		replace: "front: bayFront('service-row') - 20,",
		tests: [
			'src/lib/visit/city/metropolis/wards/towns',
			'src/lib/visit/city/metropolis/nav',
			'src/lib/visit/city/metropolis/terrain'
		]
	},
	{
		name: 'Service Row’s sheds close the way east from its stand',
		file: 'src/lib/visit/city/metropolis/wards/service-town.ts',
		find: 'row: { front: 6, s0: 44,',
		replace: 'row: { front: 6, s0: 30,',
		tests: ['src/lib/visit/city/metropolis/nav', 'src/lib/visit/city/metropolis/terrain']
	},
	{
		name: 'Cache Market’s bays hang on nothing',
		file: 'src/lib/visit/city/metropolis/wards/market-town.ts',
		find: '	brackets(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'Cache Market’s footbridge goes nowhere',
		file: 'src/lib/visit/city/metropolis/wards/market-town.ts',
		find: '	gantry(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'Cache Market’s hall stands over its bays',
		file: 'src/lib/visit/city/metropolis/wards/market-town.ts',
		find: "front: bayFront('cache-market'),",
		replace: "front: bayFront('cache-market') - 20,",
		tests: ['src/lib/visit/city/metropolis/wards/towns', 'src/lib/visit/city/metropolis/nav']
	},
	{
		name: 'a ride from a deck is drawn in to the spire’s radius first',
		file: 'src/lib/visit/city/metropolis/nav.ts',
		find: '[24, 32, 40, own] : [24]',
		replace: '[24] : [24]',
		tests: ['src/lib/visit/city/metropolis/nav', 'src/lib/visit/city/metropolis/terrain']
	},
	{
		name: 'the walking map walks round the decks it walks on',
		file: 'src/lib/visit/city/metropolis/nav.ts',
		find: '.filter((at) => at[1] > GROUND)',
		replace: '.filter((at) => at[1] > -100)',
		tests: ['src/lib/visit/city/metropolis/nav', 'src/lib/visit/city/metropolis/terrain']
	},
	{
		name: 'the Edge’s stand is found by searching again',
		file: 'src/lib/visit/city/metropolis/nav.ts',
		find: 'const known = plazas.get(ward) ?? TOWN_STANDS[ward];',
		replace: 'const known = plazas.get(ward);',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the bays hang on nothing',
		file: 'src/lib/visit/city/metropolis/wards/edge-town.ts',
		find: '	brackets(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the Edge’s tower stands over its bays',
		file: 'src/lib/visit/city/metropolis/wards/edge-town.ts',
		find: "front: bayFront('edge'),",
		replace: "front: bayFront('edge') - 20,",
		tests: [
			'src/lib/visit/city/metropolis/wards/towns',
			'src/lib/visit/city/metropolis/nav',
			'src/lib/visit/city/metropolis/terrain'
		]
	},
	{
		name: 'the walking map walks through buildings',
		file: 'src/lib/visit/city/metropolis/nav.ts',
		find: '.filter((at) => at[1] > GROUND)',
		replace: '.filter(() => false)',
		tests: [
			'src/lib/visit/city/metropolis/wards/towns',
			'src/lib/visit/city/metropolis/nav',
			'src/lib/visit/city/metropolis/terrain'
		]
	},
	{
		name: 'the outer wall is bricked across the boats and the bridge',
		file: 'src/lib/visit/city/metropolis/skyline/rampart.ts',
		find: 'blocks.keepOut = inGate;',
		replace: 'blocks.keepOut = undefined;',
		tests: ['src/lib/visit/city/metropolis/skyline/rampart']
	},
	{
		name: 'a software GPU is called ready',
		file: 'src/lib/app/screens/gpu.ts',
		find: 'adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter',
		replace: 'false',
		tests: ['src/lib/app/screens/gpu']
	},
	{
		name: 'the quay crowds the way in',
		file: 'src/lib/visit/city/metropolis/quay.ts',
		find: '\tnorth: 16,',
		replace: '\tnorth: 5,',
		tests: ['src/lib/visit/city/metropolis/quay']
	},
	{
		name: 'the quay is all one height',
		file: 'src/lib/visit/city/metropolis/quay.ts',
		find: 'if (storeys === last) storeys = storeys === 5 ? 3 : storeys + 1;',
		replace: 'storeys = 3;',
		tests: ['src/lib/visit/city/metropolis/quay']
	},
	{
		name: 'the quay is drawn mirrored',
		file: 'src/lib/visit/city/metropolis/quay.ts',
		find: '\tx: [0, 0, -1],',
		replace: '\tx: [0, 0, 1],',
		tests: ['src/lib/visit/city/metropolis/quay']
	},
	{
		name: 'the harbour stares at a wall again',
		file: 'src/lib/visit/city/metropolis/nav.ts',
		find: 'look: TOWN_LOOKS[ward] ?? [x + 6, 60, z - 44],',
		replace: 'look: [x + 6, 60, z - 44],',
		tests: ['src/lib/visit/city/metropolis/quay', 'src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the city stands on the line out in the country',
		file: 'src/lib/kit/atlas/index.ts',
		find: '\treturn Math.min(circle, corridor);',
		replace: '\treturn circle + corridor * 0;',
		tests: ['src/lib/kit/atlas']
	},
	{
		name: 'the train starts by the city again',
		file: 'src/lib/visit/street/layout.ts',
		find: 'export const LINE = { tunnel: 105, start: 2400, behind: 110 } as const;',
		replace: 'export const LINE = { tunnel: 105, start: 290, behind: 110 } as const;',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the train crawls in',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'export const RIDE = { from: LINE.start - 30, pace: 70, brake: 110 } as const;',
		replace: 'export const RIDE = { from: LINE.start - 30, pace: 40, brake: 110 } as const;',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the tunnel is lit all the way',
		file: 'src/lib/visit/street/ways/train.ts',
		find: '\treturn Math.max(0, 1 - near / LAMPS.reach) * stutter;',
		replace: '\treturn stutter;',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'no lamp stutters',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'const stutter = dying && Math.sin(time * 47 + lamp) > 0 ? 0.15 : 1;',
		replace: 'const stutter = dying && time < 0 ? 0.15 : 1;',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the street goes dark only in the open, not the tunnel',
		file: 'src/lib/visit/street/street-set.ts',
		find: '? tunnelLightAt(offset, this.time)',
		replace: '? undefined',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'it whispers the same thing every time',
		file: 'src/lib/kit/watcher/voice.ts',
		find: 'export const whisper = (n: number) =>',
		replace: 'export const whisper = (n: number) => WHISPERS[0] ?? n ? WHISPERS[0] :',
		tests: ['src/lib/kit/watcher']
	},
	{
		name: 'the HUD speaks plainly again',
		file: 'src/lib/kit/watcher/status.ts',
		find: "	exposed: { label: 'IT SEES YOU', risk: 'LOCKED ON' },",
		replace: "	exposed: { label: 'EXPOSED', risk: 'LOCKED ON' },",
		tests: ['src/lib/kit/watcher']
	},
	{
		name: 'the run’s first word comes in the warp',
		file: 'src/lib/visit/story/script.ts',
		find: '\t\t\tat: 5,\n\t\t\tseconds: 4,',
		replace: '\t\t\tat: 1.5,\n\t\t\tseconds: 4,',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'valgrind never frees the safehouse',
		file: 'src/lib/visit/later/safehouse.ts',
		find: "if (beat === 'valgrind') this.freeing ??= 0;",
		replace: "if (beat === 'valgrind') void 0;",
		tests: ['src/lib/visit/later']
	},
	{
		name: 'the safehouse stays freed for the next visit',
		file: 'src/lib/visit/later/safehouse.ts',
		find: '\t\t\tthis.cells.setChaos(0, [0, 0, 0]);\n',
		replace: '',
		tests: ['src/lib/visit/later']
	},
	{
		name: 'the run has no words to type',
		file: 'src/lib/visit/story/script.ts',
		find: '\t\tquick: [leg.quick],\n',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'skip in the run goes back to the portal',
		file: 'src/lib/visit/story/script.ts',
		find: '\t\tafter: leg.seconds ?? FLEE_SECONDS\n',
		replace: '\t\tafter: leg.seconds ?? FLEE_SECONDS,\n\t\tturn: true\n',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the run checks the fall’s words',
		file: 'src/lib/visit/story/chase.ts',
		find: 'quicks = () => this.host.beat()?.quick ?? [];',
		replace: "quicks = () => BEATS.find((b) => b.id === 'fall')!.quick ?? [];",
		tests: ['src/lib/visit/story']
	},
	{
		name: 'WINSLOW is himself all through the chase',
		file: 'src/lib/visit/story/script.ts',
		find: "chase2: { who: 'overrun',",
		replace: "chase2: { who: 'butler',",
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the recruiting suite finds no candidate',
		file: 'src/lib/visit/breakin/intrusion.ts',
		find: "...say('good', '1 match: tyler @ nexus.grid'),",
		replace: "...say('good', '0 matches'),",
		tests: ['src/lib/visit/breakin']
	},
	{
		name: 'the city’s machine claims all of /home again',
		file: 'src/lib/visit/city/hub/box.ts',
		find: 'export const OWNED = /^\\/(etc|mnt|dev|var|srv)(\\/|$)|^\\/home\\/visitor(\\/|$)/;',
		replace: 'export const OWNED = /^\\/(etc|mnt|dev|var|srv|home)(\\/|$)/;',
		tests: ['src/lib/visit/city/hub']
	},
	{
		name: 'a place answers for the machine’s paths',
		file: 'src/lib/kit/explore/place.ts',
		find: '\tif (MACHINE_WORDS.includes(name) && args.some(machine)) return undefined;\n',
		replace: '',
		tests: ['src/lib/kit/explore']
	},
	{
		name: 'the opening lets you into the owner’s home',
		file: 'src/lib/visit/story/story.ts',
		find: '\t\tif (!inOwnerHome(path)) return false;\n',
		replace: '\t\treturn false;\n',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the shell lets you into what is shut',
		file: 'src/lib/kit/shell/shell-context.ts',
		find: 'readonly shut = (path: string) => this.host.denied?.(path) ?? false;',
		replace: 'readonly shut = (path: string) => false && !!this.host;',
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'searching walks into what is shut',
		file: 'src/lib/kit/shell/shell-context.ts',
		find: 'const out = walk(from, all, this.root).filter(({ path }) => !this.shut(path));',
		replace: 'const out = walk(from, all, this.root);',
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'cd takes a section by its bare name again',
		file: 'src/lib/kit/shell/shell-context.ts',
		find: "readonly destination = (input: string | undefined) => this.at(input ?? '~');",
		replace:
			"readonly destination = (input: string | undefined) =>\n\t\tinput && ['about', 'experience', 'projects', 'skills', 'contact'].includes(input) ? `/home/tyler/${input}` : this.at(input ?? '~');",
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'bare cd goes to the root, not home',
		file: 'src/lib/kit/shell/shell-context.ts',
		find: "readonly destination = (input: string | undefined) => this.at(input ?? '~');",
		replace: "readonly destination = (input: string | undefined) => this.at(input ?? '/');",
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'the résumé is at the top of the tree again',
		file: 'src/lib/content/fs.ts',
		find: 'export const sectionPath = (id: string) => `${OWNER_HOME}/${id}`;',
		replace: 'export const sectionPath = (id: string) => `/${id}`;',
		tests: ['src/lib/content']
	},
	{
		name: 'the owner’s home is somewhere else than the sections',
		file: 'src/lib/content/fs.ts',
		find: "if (home !== 'home' || owner !== OWNER || !section) return HUB_ID;",
		replace: "if (home !== 'home' || !section) return HUB_ID;",
		tests: ['src/lib/content']
	},
	{
		name: '~ is the root again',
		file: 'src/lib/content/fs.ts',
		find: '.replace(/^~(?=\\/|$)/, homePath())',
		replace: ".replace(/^~(?=\\/|$)/, '/')",
		tests: ['src/lib/content']
	},
	{
		name: 'your home keeps the guest’s name',
		file: 'src/lib/content/fs.ts',
		find: '\tif (home && alias) home.name = alias;',
		replace: '\tvoid home;',
		tests: ['src/lib/content']
	},
	{
		name: 'a door is aimed at by its bare name',
		file: 'src/lib/kit/shell/aim.ts',
		find: 'if (folder !== OWNER_HOME || !typed) return undefined;',
		replace: 'if (!typed) return undefined;',
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'ls never marks where you are',
		file: 'src/lib/kit/shell/shell-context.ts',
		find: "const here = path === sectionPath(this.state.cwd) ? ' <' : '';",
		replace: "const here = '';",
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'a fumbled drill never lets you on',
		file: 'src/lib/visit/story/story.ts',
		find: 'if (beat.drill && ++this.fumbled >= 2) {',
		replace: 'if (beat.drill && ++this.fumbled >= 99) {',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'fumbles carry over from one drill to the next',
		file: 'src/lib/visit/story/story.ts',
		find: '\t\tthis.fumbled = 0;\n',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the safehouse never turns the head to the jar',
		file: 'src/lib/visit/later/safehouse.ts',
		find: "if (what === 'jar') return grown(JAR);",
		replace: '',
		tests: ['src/lib/visit/later']
	},
	{
		name: 'the live heap crowds in on the leak, its pointers to it',
		file: 'src/lib/visit/later/safehouse.ts',
		find: 'const far = 34 + random() * 46;',
		replace: 'const far = 4 + random() * 46;',
		tests: ['src/lib/visit/later']
	},
	{
		name: 'the opening’s glance goes to the arcade even in the safehouse',
		file: 'src/lib/app/world/runner.ts',
		find: "if (place === 'safehouse') this.controller.glanceWithin(thing, place);",
		replace: "if (place === 'never') this.controller.glanceWithin(thing, place);",
		tests: ['src/lib/app/world']
	},
	{
		name: 'the chase never builds with its legs',
		file: 'src/lib/app/audio-director.ts',
		find: 'if (drive !== undefined) this.drive = drive;',
		replace: '',
		tests: ['src/lib/app/audio-director']
	},
	{
		name: 'a dodge in the fall is silent',
		file: 'src/lib/app/sound.ts',
		find: "if (deed?.verb === 'dodge') sound.play('evaded');",
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the fall never comes at you',
		file: 'src/lib/visit/story/story.ts',
		find: '\t\t\t\t\t\tif (beat.quick?.length) this.chase.quickTick();\n',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'any word twists you clear in the fall',
		file: 'src/lib/visit/story/story.ts',
		find: "return this.chase.resolve(this.chase.quickOpen, right ? 'dodge' : 'hit');",
		replace: "return this.chase.resolve(this.chase.quickOpen, 'dodge');",
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a hit in the fall costs nothing',
		file: 'src/lib/visit/story/chase.ts',
		find: "\t\t\tthis.host.emit({ type: 'advanced', what: 'struck' });\n\t\t\treturn this.host.say(['it hits you.",
		replace: "\t\t\treturn this.host.say(['it hits you.",
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the fall clocks you under reduced motion',
		file: 'src/lib/visit/story/chase.ts',
		find: "this.resolve(i, this.host.clocked() ? 'hit' : 'dodge');",
		replace: "this.resolve(i, 'hit');",
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a harmless command in the fall is a miss',
		file: 'src/lib/visit/story/story.ts',
		find: '!HARMLESS.includes(asked.name)',
		replace: 'true',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the fall’s word stays up after it is answered',
		file: 'src/lib/visit/story/chase.ts',
		find: '\t\tthis.host.set({ quick: undefined, command: undefined });\n',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the attack lands beside you when you do nothing',
		file: 'src/lib/visit/street/fx/fall.ts',
		find: "const miss = outcome?.how === 'dodge' ? 7 : 0;",
		replace: 'const miss = 7;',
		tests: ['src/lib/visit/street/fx/fall']
	},
	{
		name: 'a dodged attack hangs in the air',
		file: 'src/lib/visit/street/fx/fall.ts',
		find: "(outcome ? t < end + (outcome.how === 'dodge' ? 0.8 : 0.25) : t < end + 0.25)",
		replace: 'true',
		tests: ['src/lib/visit/street/fx/fall']
	},
	{
		name: 'debris spins down through the eyes',
		file: 'src/lib/visit/street/fx/fall.ts',
		find: 'if (far >= FALL_CLEAR) return at;',
		replace: 'return at;',
		tests: ['src/lib/visit/street/fx/fall']
	},
	{
		name: 'the city’s bodies never reach the maw',
		file: 'src/lib/visit/street/fx/fall.ts',
		find: 'if (k < 0 || k >= 1) return undefined;',
		replace: 'if (k < 0) return undefined;',
		tests: ['src/lib/visit/street/fx/fall']
	},
	{
		name: 'the fall jumps',
		file: 'src/lib/visit/street/fx/fall.ts',
		find: 'if (t <= fast) return 0.5 * FALL.g * t * t;',
		replace: 'if (t <= fast) return 5 + 0.5 * FALL.g * t * t;',
		tests: ['src/lib/visit/street/fx/fall']
	},
	{
		name: 'the portal opens away from where you fall',
		file: 'src/lib/visit/street/fx/fall.ts',
		find: 'return [u, y - RIFT.below + EYES, s];',
		replace: 'return [u + 30, y - RIFT.below + EYES, s];',
		tests: ['src/lib/visit/street/fx/fall']
	},
	{
		name: 'the shader throws the slab from somewhere else',
		file: 'src/lib/engine/shaders/wgsl/town.vertex.wgsl',
		find: 'const HURL_Y = -19.5;',
		replace: 'const HURL_Y = -9.5;',
		tests: ['src/lib/visit/street/fx/fall']
	},
	{
		name: 'the espresso bar’s building lays its shopfront through the room',
		file: 'src/lib/visit/street/street.ts',
		find: 'inCafe(u, y, s) || inAlley(u, y, s)',
		replace: 'inAlley(u, y, s)',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'the street’s animals stay once the city has woken',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'this.alive !== undefined && this.alive > seed * EMPTIES;',
		replace: 'false;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'figures are drawn though they should be hidden',
		file: 'src/lib/engine/voxels/jointed-figures.ts',
		find: 'if (hidden) {',
		replace: 'if (false) {',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'nobody stops to stare at you',
		file: 'src/lib/visit/street/folk/crowd.ts',
		find: "if (due && w.machine.state !== 'staring') w.machine.go('staring');",
		replace: '',
		tests: ['src/lib/visit/street/folk/crowd']
	},
	{
		name: 'a turned one comes right onto your way',
		file: 'src/lib/visit/street/folk/crowd.ts',
		find: 'u: you.u + Math.sign(w.u - you.u) * LUNGE.clear,',
		replace: 'u: you.u,',
		tests: ['src/lib/visit/street/folk/crowd']
	},
	{
		name: 'a person never loses what they were',
		file: 'src/lib/engine/voxels/jointed-figures.ts',
		find: "(part.form === 'monster') !== (turn ?? 0) >= swapAt(p)",
		replace: "part.form === 'monster'",
		tests: ['src/lib/visit/street/folk/turned']
	},
	{
		name: 'the pack is left behind for good',
		file: 'src/lib/visit/street/pack.ts',
		find: 'this.length - PACK.far\n',
		replace: '0\n',
		tests: ['src/lib/visit/street/pack']
	},
	{
		name: 'the pack never takes you when you are caught',
		file: 'src/lib/visit/street/street-set.ts',
		find: "return thing === 'globe' ? this.pack.hold() : this.pack.take();",
		replace: 'return;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'every leg of the chase looks back',
		file: 'src/lib/visit/story/chase.ts',
		find: 'if (this.host.clocked() && LOOKS_BACK.includes(beat.id))',
		replace: 'if (this.host.clocked())',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the world slows without a sound of it',
		file: 'src/lib/app/sound.ts',
		find: 'sound.setSlowed(rate < 1)',
		replace: 'sound.setSlowed(false)',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'walkers walk through one another',
		file: 'src/lib/visit/street/folk/crowd.ts',
		find: 'if (far >= need) continue;',
		replace: 'continue;',
		tests: ['src/lib/visit/street/folk/crowd']
	},
	{
		name: 'walkers snap round on the spot',
		file: 'src/lib/visit/street/folk/crowd.ts',
		find: 'w.heading = wrap(w.heading + clamp(off, -TURN * dt, TURN * dt));',
		replace: 'w.heading = toward;',
		tests: ['src/lib/visit/street/folk/crowd']
	},
	{
		name: 'the street’s lamps ignore where the eyes are',
		file: 'src/lib/visit/street/signage/lights.ts',
		find: '.sort((a, b) => gap(a, eye) - gap(b, eye));',
		replace: ';',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'an alley is left open to the building behind its walls',
		file: 'src/lib/visit/street/buildings/side-alleys.ts',
		find: 'put(at(a.deep - FINE / 2), y, s, wall(a.deep, j, i));',
		replace: 'void j;',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'the portal never opens in the world',
		file: 'src/lib/visit/street/street-set.ts',
		find: "this.opened = clock(this.opened, 'through');",
		replace: 'this.opened = undefined;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the portal never closes behind you',
		file: 'src/lib/visit/street/fx/rift.ts',
		find: 't === undefined || t > RIFT.reached + 3 ? undefined : t;',
		replace: 't;',
		tests: ['src/lib/visit/street/fx/fall', 'src/lib/visit/street/street-set']
	},
	{
		name: 'the portal lights nothing',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'this.skin.setRift(open, riftAt(), riftForm(open) * 1.4);',
		replace: 'this.skin.setRift(open, riftAt(), 0);',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the world forgets how an attack went',
		file: 'src/lib/visit/street/street-set.ts',
		find: '\t\t\tthis.outcomes[detail] = { how: verb, at: this.falling };',
		replace: '\t\t\tvoid detail;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the block from above is no bigger than the slab',
		file: 'src/lib/visit/street/street-set.ts',
		find: "size: quick.attack === 'block' ? 2.6 : 1",
		replace: 'size: 1',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the feet stay at the edge in the fall',
		file: 'src/lib/app/world/character-controller.ts',
		find: '\t\t\t\t\t\t\t\tthis.falling += delta;\n',
		replace: '',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'the street’s signs show through the walls behind it',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'if (this.at === BEHIND || this.along > ARCADE.s) return [];',
		replace: 'if (this.along > ARCADE.s) return [];',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the buildings fill the ways through to the quarter',
		file: 'src/lib/visit/street/street.ts',
		find: 'inPassage(u, y, s) || inCafe(u, y, s)',
		replace: 'inCafe(u, y, s)',
		tests: ['src/lib/visit/street/quarter', 'src/lib/visit/street/street']
	},
	{
		name: 'the quarter has no ground',
		file: 'src/lib/visit/street/quarter.ts',
		find: '\tground(blocks);\n};',
		replace: '};',
		tests: ['src/lib/visit/street/quarter']
	},
	{
		name: 'the quarter is open to the far side',
		file: 'src/lib/visit/street/quarter.ts',
		find: '\twalls(blocks);\n',
		replace: '',
		tests: ['src/lib/visit/street/quarter']
	},
	{
		name: 'no bars in the arches',
		file: 'src/lib/visit/street/quarter.ts',
		find: '\t\tif (i % 2) return;',
		replace: '\t\treturn;',
		tests: ['src/lib/visit/street/quarter']
	},
	{
		name: 'the wreck never comes down',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'return { offset, angle: WRECK.angle * falling * falling };',
		replace: 'return { offset, angle: 0 };',
		tests: ['src/lib/visit/street/station', 'src/lib/visit/street/street-set']
	},
	{
		name: 'the wreck comes down all at once',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'return { offset, angle: WRECK.angle * falling * falling };',
		replace: 'return { offset, angle: WRECK.angle * Math.sign(falling) };',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the wreck’s nose stops short of the ground',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'angle: Math.asin((TRAIN_FLOOR - FLOOR) / TRAIN.car),',
		replace: 'angle: Math.asin((TRAIN_FLOOR - FLOOR) / TRAIN.car) * 0.8,',
		tests: ['src/lib/visit/street/station', 'src/lib/visit/street/ways/chase']
	},
	{
		name: 'a world built later finds the wreck still coming',
		file: 'src/lib/visit/street/ways/train.ts',
		find: "[this.run, this.clock] = ['wrecking', beat === 'chase4' ? 0 : 100];",
		replace: "[this.run, this.clock] = ['wrecking', 0];",
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the wreck stays for the next visit',
		file: 'src/lib/visit/street/ways/train.ts',
		find: "if (this.run === 'wrecking') [this.run, this.clock] = ['running', 0];",
		replace: '',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the arches never give way',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'this.span = clock(this.span, LEGS[3].id);',
		replace: 'this.span = undefined;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the shader lets the arches go at the tunnel’s mouth',
		file: 'src/lib/engine/shaders/wgsl/chunks/alive.wgsl',
		find: 'const SPAN_U1 = -33.5;',
		replace: 'const SPAN_U1 = -28.5;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the first stretch never falls in the shader',
		file: 'src/lib/engine/shaders/wgsl/chunks/alive.wgsl',
		find: 'const FIRST_FOOT = 184.0;',
		replace: 'const FIRST_FOOT = 208.5;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the station falls before you come back down through it',
		file: 'src/lib/visit/street/alive.ts',
		find: 'const STATION_CLEAR = RAIL.s + TRAIN.half + 11.75;',
		replace: 'const STATION_CLEAR = RAIL.s - 12;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the wreck’s ways are offered before the arches go',
		file: 'src/lib/visit/street/ways/chase.ts',
		find: 'waits: WRECK.arrive - 0.2,',
		replace: 'waits: 0.2,',
		tests: ['src/lib/visit/street/ways/chase']
	},
	{
		name: 'a way into the quarter goes through a wall',
		file: 'src/lib/visit/street/ways/chase.ts',
		find: '[out(-6), 49.5],\n\t\t\t\t[out(-9), 49],',
		replace: '[out(-6), 53.5],\n\t\t\t\t[out(-9), 53],',
		tests: ['src/lib/visit/street/ways/chase']
	},
	{
		name: 'every prize opens its way, carried or not',
		file: 'src/lib/visit/story/chase.ts',
		find: '.filter(([, t]) => this.host.holds(t.needs))',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a token is never counted',
		file: 'src/lib/visit/story/story.ts',
		find: "prize === 'token' ? this.arcade.state.tokens > 0 : this.arcade.state.carried.includes(prize);",
		replace: 'this.arcade.state.carried.includes(prize);',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the snow globe spares nothing',
		file: 'src/lib/visit/story/chase.ts',
		find: "const spared = this.host.holds('globe') && !this.thrown;",
		replace: 'const spared = false;',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the snow globe spares every strike',
		file: 'src/lib/visit/story/chase.ts',
		find: '\t\t\tthis.thrown ||= spared;\n',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the wreck’s ways come without what was seen',
		file: 'src/lib/visit/story/chase.ts',
		find: 'const lines = [...(beat.landed ?? []), ...noticed];',
		replace: 'const lines = [...noticed];',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'you can run before the wreck is down',
		file: 'src/lib/visit/story/chase.ts',
		find: '\t\tif (this.host.elapsed() < waits) return;\n',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a prize’s way is taken without a word',
		file: 'src/lib/visit/story/chase.ts',
		find: "if (tool) this.host.emit({ type: 'said', lines: [tool.used], show: true });",
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'skip in the turn goes to the city, not off the edge',
		file: 'src/lib/visit/story/story.ts',
		find: "if (beat.turn) return 'through';",
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the street turns in silence',
		file: 'src/lib/app/sound.ts',
		find: "\tseen: 'flood',",
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the shutter gives way in silence',
		file: 'src/lib/app/sound.ts',
		find: "\tcliff: 'crack',",
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the city never wakes',
		file: 'src/lib/visit/street/street-set.ts',
		find: "this.alive = clock(this.alive, 'seen');",
		replace: 'this.alive = undefined;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the next beat hurries a city already waking',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'return by === undefined ? undefined : keep ? (now ?? by) : by;',
		replace: 'return by;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'a beat after the mood leaves every clock long done',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'const keep = this.paced && this.at !== undefined;',
		replace: 'const keep = true;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the shutter never gives way',
		file: 'src/lib/visit/street/street-set.ts',
		find: "this.shutter = clock(this.shutter, 'cliff');",
		replace: 'this.shutter = undefined;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the arcade’s doors stay across the way when open',
		file: 'src/lib/visit/street/fx/glass.ts',
		find: 'const wide = half * shut;',
		replace: 'const wide = half;',
		tests: ['src/lib/visit/street/doors']
	},
	{
		name: 'the sea is drawn under the street',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'hole = () => (this.shown ? hole() : undefined);',
		replace: 'hole = () => undefined;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'a hole in the sea where the street is not drawn',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'hole = () => (this.shown ? hole() : undefined);',
		replace: 'hole = () => hole();',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'signs hang in the air where the street has fallen',
		file: 'src/lib/visit/street/street-set.ts',
		find: '				!this.fallen(sign.at)',
		replace: '				true',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the city wakes at the shut end, not at FOUR NINES',
		file: 'src/lib/visit/street/alive.ts',
		find: 'export const aliveAt = (s: number) => Math.max(0, ALIVE.from - s) / ALIVE.speed;',
		replace: 'export const aliveAt = (s: number) => Math.max(0, s - GATE.s) / ALIVE.speed;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the shader wakes the city at another pace',
		file: 'src/lib/engine/shaders/wgsl/chunks/alive.wgsl',
		find: 'const ALIVE_SPEED = 12.0;',
		replace: 'const ALIVE_SPEED = 20.0;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the shader lets a different stretch fall',
		file: 'src/lib/engine/shaders/wgsl/chunks/alive.wgsl',
		find: 'const FALL_FOOT = vec4<f32>(90.0, 70.0, 47.0, -6.0);',
		replace: 'const FALL_FOOT = vec4<f32>(90.0, 60.0, 47.0, -6.0);',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'every building decays',
		file: 'src/lib/visit/street/alive.ts',
		find: "return h < 0.4 ? 'decay' : h < 0.7 ? 'tentacles' : 'twist';",
		replace: "return 'decay';",
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'a stretch falls under where you stand',
		file: 'src/lib/visit/street/alive.ts',
		find: '{ foot: LEGS[1].from[1] + 6, top: LEGS[0].from[1] + 6, at: LEGS[1].id },',
		replace: '{ foot: LEGS[1].from[1] - 6, top: LEGS[0].from[1] + 6, at: LEGS[1].id },',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the city wakes while you are still inside',
		file: 'src/lib/visit/street/alive.ts',
		find: "const ASLEEP = ['ride', 'platform', 'roam', 'arcade', 'leave', 'stare', 'stir', 'notice'];",
		replace: "const ASLEEP = ['ride', 'platform', 'roam'];",
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the sea is drawn under the calm city past the tunnel',
		file: 'src/lib/visit/street/alive.ts',
		find: 's1: ARCADE.s + 92,\n\thalf: CLIFF.half',
		replace: 's1: ARCADE.s + 92,\n\thalf: 160',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'a leg of the chase leads back toward FOUR NINES',
		file: 'src/lib/visit/street/ways/chase.ts',
		find: '[-1, 100]\n',
		replace: '[-1, 160]\n',
		tests: ['src/lib/visit/street/ways/chase']
	},
	{
		name: 'a leg starts somewhere the last did not come out',
		file: 'src/lib/visit/street/ways/chase.ts',
		find: '\t\tfrom: [-2, 64],',
		replace: '\t\tfrom: [-2, 60],',
		tests: ['src/lib/visit/street/ways/chase']
	},
	{
		name: 'it strikes again every frame it waits',
		file: 'src/lib/visit/story/chase.ts',
		find: '\t\tthis.struck = true;\n',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the first stretch waits for the chase instead of falling as the city wakes',
		file: 'src/lib/visit/street/alive.ts',
		find: "at: 'seen' },",
		replace: "at: 'chase1' },",
		tests: ['src/lib/visit/street/alive', 'src/lib/visit/street/street-set']
	},
	{
		name: 'the shutter’s signs hang in the air once it has gone',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'if ((this.shutter ?? -1) > 0.5 && s < CLIFF.near + 1.5) return true;',
		replace: '',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the chase never catches you',
		file: 'src/lib/visit/story/chase.ts',
		find: 'if (!this.host.clocked() || this.host.elapsed() < waits + LEG_SECONDS) return;',
		replace: 'return;',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the chase runs against a clock under reduced motion',
		file: 'src/lib/visit/story/story.ts',
		find: '\t\tthis.clocked = !reduced;',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'caught in the chase, you are left where you stand',
		file: 'src/lib/visit/story/chase.ts',
		find: 'if (this.host.elapsed() >= waits + LEG_SECONDS + STRUCK_SECONDS)\n\t\t\tthis.run(beat, beat.ways![0]);',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the chase strikes without a lash to see',
		file: 'src/lib/visit/story/chase.ts',
		find: "deed: { verb: 'strike', thing: spared ? 'globe' : 'grab' }",
		replace: "deed: { verb: 'strike', thing: 'grab' }",
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the Watcher’s way costs nothing',
		file: 'src/lib/visit/story/story.ts',
		find: "if (this.state.advice[way]?.includes('watcher') && !this.struck) this.strike(true);",
		replace: '',
		tests: ['src/lib/visit/story/story.test']
	},
	{
		name: 'the ways still point down the crew’s colours after you run',
		file: 'src/lib/visit/story/chase.ts',
		find: 'this.host.set({ choices: undefined, advice: {} });',
		replace: 'this.host.set({ choices: undefined });',
		tests: ['src/lib/visit/story/story.test']
	},
	{
		name: 'the crew do not answer when you pick a side',
		file: 'src/lib/visit/story/chase.ts',
		find: 'if (reply) this.host.set',
		replace: 'if (false) this.host.set',
		tests: ['src/lib/visit/story/story.test']
	},
	{
		name: 'a strike costs nothing',
		file: 'src/lib/visit/story/direct.ts',
		find: "if (event === 'caught' || event === 'struck') commands.dispatch('watcher.scare', SCARE);",
		replace: "if (event === 'caught') commands.dispatch('watcher.scare', SCARE);",
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the next leg comes before you have got there',
		file: 'src/lib/visit/story/chase.ts',
		find: 'return this.running <= 0 ? next : undefined;',
		replace: 'return next;',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'you can run two ways at once',
		file: 'src/lib/visit/story/chase.ts',
		find: "if (this.running !== undefined) return this.host.say(['you are already running.']);",
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'any word runs in the chase',
		file: 'src/lib/visit/story/chase.ts',
		find: '\t\tif (!ways.includes(way))',
		replace: '\t\tif (!way)',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a later leg puts you back where it began',
		file: 'src/lib/visit/story/story.ts',
		find: "if ((beat.ways || beat.id === 'cliff') && this.chase.ran) return `run:${this.chase.ran}`;",
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the ways stay offered while you run',
		file: 'src/lib/visit/story/story.ts',
		find: '\t\tthis.set({ choices: undefined });\n\t\tthis.pace(',
		replace: '\t\tthis.pace(',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'Tab does not complete the chase’s ways',
		file: 'src/lib/visit/story/story.ts',
		find: 'if (fits.length === 1) return { line: `cd ${fits[0]}`, options: [] };',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a skipped tutorial plays the whole chase',
		file: 'src/lib/visit/story/story.ts',
		find: "return this.hurried && beat.id === 'seen' ? 'through' : next;",
		replace: 'return next;',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a run starts at its goal, not where it begins',
		file: 'src/lib/app/world/character-controller.ts',
		find: 'if (this.ground !== ground) this.putAt(ground, from ?? goal);',
		replace: 'if (this.ground !== ground) this.putAt(ground, goal);',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'forgets its vote after a crash',
		file: 'src/lib/sims/system/raft.ts',
		find: 'Object.assign(this, disk);',
		replace: 'Object.assign(this, disk);\n\t\tthis.votedFor = undefined;',
		tests: ['src/lib/sims/system/raft', 'src/lib/sims/system/fleet']
	},
	{
		name: 'quorum of two in five',
		file: 'src/lib/sims/system/raft.ts',
		find: 'return Math.floor((this.peers.length + 1) / 2) + 1;',
		replace: 'return 2;',
		tests: ['src/lib/sims/system/raft', 'src/lib/sims/system/fleet']
	},
	{
		name: 'votes for a stale log',
		file: 'src/lib/sims/system/raft.ts',
		find: 'granted = m.term === this.term && free && upToDate;',
		replace: 'granted = m.term === this.term && free;',
		tests: ['src/lib/sims/system/raft', 'src/lib/sims/system/fleet']
	},
	{
		name: 'commits old terms by counting (figure 8)',
		file: 'src/lib/sims/system/raft.ts',
		find: 'if (this.termAt(n) !== this.term) break;',
		replace: '',
		tests: ['src/lib/sims/system/raft', 'src/lib/sims/system/fleet']
	},
	{
		name: 'no pre-vote',
		file: 'src/lib/sims/system/raft.ts',
		find: 'if (ctx.now >= this.electionDue) this.campaign(ctx, true);',
		replace: 'if (ctx.now >= this.electionDue) this.campaign(ctx, false);',
		tests: ['src/lib/sims/system/raft', 'src/lib/sims/system/fleet']
	},
	{
		name: 'no check-quorum',
		file: 'src/lib/sims/system/raft.ts',
		find: 'if (!this.hasQuorum(ctx.now)) {',
		replace: 'if (false) {',
		tests: ['src/lib/sims/system/raft', 'src/lib/sims/system/fleet']
	},
	{
		name: 'no idempotent propose',
		file: 'src/lib/sims/system/raft.ts',
		find: 'if (existing >= 0) return existing + 1;',
		replace: '',
		tests: ['src/lib/sims/system/raft', 'src/lib/sims/system/fleet']
	},
	{
		name: 'no capacity check',
		file: 'src/lib/sims/system/services/fleet.ts',
		find: 'if (this.cpuUsed(data.node) + this.apps.get(i.app)!.cpu > NODE_CPU) return;',
		replace: '',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'no disruption budget',
		file: 'src/lib/sims/system/services/fleet.ts',
		find: 'if (data.planned && i.ready && before - 1 < floorOf(app)) return;',
		replace: '',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'a machine that is not ready is given work',
		file: 'src/lib/sims/system/services/fleet.ts',
		find: 'if (!i || i.node || !node?.ready || node.cordoned) return;',
		replace: 'if (!i || i.node) return;',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'agent obeys stale orders',
		file: 'src/lib/sims/system/services/containers.ts',
		find: 'if (revision < this.revision) return;',
		replace: '',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'evicts during a mass outage',
		file: 'src/lib/sims/system/services/fleet.ts',
		find: 'if (silent.length > p.workers.size / 2) {',
		replace: 'if (false) {',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'a rollout ignores the surge limit',
		file: 'src/lib/sims/system/services/fleet.ts',
		find: 'const room = app.replicas + (old.length ? FLEET.surge : 0) - all.length;',
		replace: 'const room = app.replicas + (old.length ? 99 : 0) - all.length;',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'scale-down without waiting',
		file: 'src/lib/sims/system/services/fleet.ts',
		find: 'p.now - this.low.get(app.name)! >= FLEET.scaleDownAfter',
		replace: 'true',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'a drain ignores the budget',
		file: 'src/lib/sims/system/services/fleet.ts',
		find: 'return settled && (!i.ready || this.readyOf(app.name) - 1 >= floorOf(app));',
		replace: 'return true;',
		tests: ['src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'lease taken while held',
		file: 'src/lib/sims/system/services/control.ts',
		find: 'if (held && held.expires > ask.at && held.holder !== ask.who) granted = false;',
		replace: 'if (false) granted = false;',
		tests: ['src/lib/sims/system/services.test.ts', 'src/lib/sims/system/fleet.test.ts']
	},
	{
		name: 'no store dedupe',
		file: 'src/lib/sims/system/services/derived.ts',
		find: 'if (!this.env.safeguards.idempotency) this.take(record, ctx.now);',
		replace: 'this.take(record, ctx.now);',
		tests: ['src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'no last-writer-wins',
		file: 'src/lib/sims/system/services/derived.ts',
		find: "const replace = !this.env.safeguards.ordering && event.datum.kind === 'register';",
		replace: "const replace = event.datum.kind === 'register';",
		tests: ['src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'a store takes work from a lease that has passed',
		file: 'src/lib/sims/system/services/derived.ts',
		find: 'if (epoch < fence) return reply(this.next.get(partition) ?? 0, true);',
		replace: '',
		tests: ['src/lib/sims/system/services.test.ts', 'src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'a store that lost its place is never asked',
		file: 'src/lib/sims/system/services/pump.ts',
		find: 'if (ctx.now - (this.probed.get(key) ?? -Infinity) < PUMP.probe) return;',
		replace: 'return;',
		tests: ['src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'a poison record stalls its partition',
		file: 'src/lib/sims/system/services/pump.ts',
		find: 'if (record.event.poison && !this.env.fixed && !this.setAside(ctx, p, record)) break;',
		replace: 'if (record.event.poison && !this.env.fixed) break;',
		tests: ['src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'rebuild keeps the damage',
		file: 'src/lib/sims/system/city.ts',
		find: 'this.derived(id)?.restart();',
		replace: '',
		tests: ['src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'replay forgets that the consumers are fixed',
		file: 'src/lib/sims/system/city.ts',
		find: 'this.env.fixed = true;',
		replace: '',
		tests: ['src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'a network repeats every message, requests too',
		file: 'src/lib/sims/system/network.ts',
		find: 'this.duplication > 0 && isRepeated(message) && this.random() < this.duplication',
		replace: 'this.duplication > 0 && this.random() < this.duplication',
		tests: ['src/lib/sims/system/flow.test.ts']
	},
	{
		name: 'clock ignores logical order',
		file: 'src/lib/sims/system/clock.ts',
		find: 'a.wall - b.wall || a.logical - b.logical || a.node.localeCompare(b.node)',
		replace: 'a.wall - b.wall',
		tests: ['src/lib/sims/system/merge.test.ts']
	},
	{
		name: 'a long outage never raises the backlog alert',
		file: 'src/lib/sims/system/alerts.ts',
		find: 'run.every((s) => s.lag > SLO.backlog)',
		replace: 'false',
		tests: ['src/lib/sims/system/alerts.test.ts']
	},
	{
		name: 'a scenario starts from damage',
		file: 'src/lib/sims/viz/session.ts',
		find: '		city.world.repair();\n		city.splitRegions(false);',
		replace: '		city.splitRegions(false);',
		tests: ['src/lib/sims/viz/session.test.ts']
	},
	{
		name: 'rollback holds despite retries',
		file: 'src/lib/visit/blackout/waves.ts',
		find: 'if (s.breaker && !s.storm) {',
		replace: 'if (true) {',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'idle consumers do work',
		file: 'src/lib/visit/blackout/waves.ts',
		find: 'Math.min(s.consumers, FLOOD.partitions) * FLOOD.each',
		replace: 's.consumers * FLOOD.each',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'refusing calls counts as a win',
		file: 'src/lib/visit/blackout/waves.ts',
		find: 'solved: (s) => s.backlog === 0 && !s.refusing && capacity(s) > arriving(s),',
		replace: 'solved: (s) => s.backlog === 0,',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'merging needs no rule',
		file: 'src/lib/visit/blackout/waves.ts',
		find: 'if (s.ordered) {\n',
		replace: 'if (true) {\n',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'replay works before the fix',
		file: 'src/lib/visit/blackout/waves.ts',
		find: 'if (!s.fixed)\n',
		replace: 'if (false)\n',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'deleted messages are forgotten',
		file: 'src/lib/visit/blackout/waves.ts',
		find: 'solved: (s) => s.fixed && !s.held && !s.stuck && !s.lost,',
		replace: 'solved: (s) => s.fixed && !s.held && !s.stuck,',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'the cost of newest-wins goes unsaid',
		file: 'src/lib/visit/blackout/waves.ts',
		find: 'only the newest change survives and the other is silently dropped.',
		replace: 'all is well.',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'no mercy after two losses',
		file: 'src/lib/visit/blackout/game.ts',
		find: 'const mercy = this.losses >= MERCY_LOSSES;',
		replace: 'const mercy = false;',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'one long frame loses the city',
		file: 'src/lib/visit/blackout/game.ts',
		find: 'const step = Math.min(MAX_STEP, Math.max(0, dt));',
		replace: 'const step = dt;',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'hints without the Line',
		file: 'src/lib/visit/blackout/game.ts',
		find: "canAsk: this.held.includes('line') && !mercy,",
		replace: 'canAsk: !mercy,',
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'a reward is taken twice',
		file: 'src/lib/kit/rewards/inventory.ts',
		find: 'if (!wanted || this.has(wanted.reward)) return undefined;',
		replace: 'if (!wanted) return undefined;',
		tests: ['src/lib/kit/rewards', 'src/lib/app/game-commands']
	},
	{
		name: 'a machine allows any move',
		file: 'src/lib/core/state-machine.ts',
		find: 'if (!this.states[from].to.includes(to)) {',
		replace: 'if (false) {',
		tests: ['src/lib/core']
	},
	{
		name: 'a child outlives its state',
		file: 'src/lib/core/state-machine.ts',
		find: 'def.child?.stop?.();\n',
		replace: '',
		tests: ['src/lib/core', 'src/lib/app']
	},
	{
		name: 'a parent takes events before its child',
		file: 'src/lib/core/state-machine.ts',
		find: 'if ((child?.offer as ((event: E) => boolean) | undefined)?.call(child, event)) return true;',
		replace: '',
		tests: ['src/lib/core']
	},
	{
		name: 'a move starts in the middle of another',
		file: 'src/lib/core/state-machine.ts',
		find: 'if (this.busy) {\n\t\t\tthis.queue.push(work);\n\t\t\treturn;\n\t\t}\n',
		replace: '',
		tests: ['src/lib/core', 'src/lib/app']
	},
	{
		name: 'a command takes a second handler',
		file: 'src/lib/core/messaging/command-bus.ts',
		find: 'throw new Error(`${command.toString()} already has a handler`);',
		replace: '',
		tests: ['src/lib/core/messaging']
	},
	{
		name: 'a state path loses the machine that holds it',
		file: 'src/lib/core/state-machine.ts',
		find: 'return this.parent ? `${this.parent.statePath(this.parent.state)}:${own}` : own;',
		replace: 'return own;',
		tests: ['src/lib/core']
	},
	{
		name: 'a state path with a machine and no state is accepted',
		file: 'src/lib/core/state-machine.ts',
		find: 'if (words.length % 2 || words.some((word) => !word))',
		replace: 'if (words.some((word) => !word))',
		tests: ['src/lib/core']
	},
	{
		name: 'the map opens nothing: a closed state always shows what is inside it',
		file: 'src/lib/app/admin/tree.ts',
		find: 'if (open.has(id) && kids.has(id)) visit(kids.get(id)!, depth + 1);',
		replace: 'if (kids.has(id)) visit(kids.get(id)!, depth + 1);',
		tests: ['src/lib/app/admin']
	},
	{
		name: 'the map says a machine moved when it was not running',
		file: 'src/lib/app/admin/live.ts',
		find: "if (!machines.length) return 'not-running';",
		replace: '',
		tests: ['src/lib/app/admin']
	},
	{
		name: 'a container does not light for the live state inside it',
		file: 'src/lib/app/admin/live.ts',
		find: 'for (const path of lit) if (path.startsWith(`${id}:`)) return true;',
		replace: '',
		tests: ['src/lib/app/admin']
	},
	{
		name: 'leaving the fight stage leaves the fight running',
		file: 'src/lib/app/game.ts',
		find: 'child: blackout.phases,\n',
		replace: '',
		tests: ['src/lib/app']
	},
	{
		name: 'forgets the world came up during the scan',
		file: 'src/lib/app/game.ts',
		find: "if (this.world.is('up')) this.stages.send({ type: 'ready' });",
		replace: '',
		tests: ['src/lib/app']
	},
	{
		name: 'the game runs on during an identity scan',
		file: 'src/lib/app/game.ts',
		find: 'if (this.scanning()) return;\n',
		replace: '',
		tests: ['src/lib/app']
	},
	{
		name: 'the arrival leaves a flight running',
		file: 'src/lib/app/world/host.ts',
		find: "if (!this.mode.is('cinematic')) this.mode.go('cinematic');",
		replace: '',
		tests: ['src/lib/app/world']
	},
	{
		name: 'a lower layer reaches up',
		file: 'src/lib/core/logging.ts',
		find: 'const isDev = import.meta.env.DEV;',
		replace: "import '#lib/app/messages';\nconst isDev = import.meta.env.DEV;",
		tests: ['src/lib/architecture.test.ts']
	},
	{
		name: 'two features depend on each other',
		file: 'src/lib/kit/watcher/hunt-level.ts',
		find: "import type { WatcherSnapshot } from './watcher';",
		replace:
			"import type { WatcherSnapshot } from './watcher';\nimport type { Sight } from '#lib/kit/stealth';",
		tests: ['src/lib/architecture.test.ts']
	},
	{
		name: 'an outsider reaches into a feature',
		file: 'src/lib/app/publish.ts',
		find: "from '#lib/kit/watcher';",
		replace: "from '#lib/kit/watcher/watcher';",
		tests: ['src/lib/architecture.test.ts']
	},
	{
		name: 'a unit’s starter is not shown by its index, so the director cannot reach it',
		file: 'src/lib/kit/rewards/index.ts',
		find: "export { serveRewards } from './serve';",
		replace: '',
		tests: ['src/lib/architecture.test.ts']
	},
	{
		name: 'a feature’s rules bring in a screen',
		file: 'src/lib/kit/watcher/index.ts',
		find: "export { huntLevel } from './hunt-level';",
		replace:
			"export { huntLevel } from './hunt-level';\nexport { default as Hud } from './Hud.svelte';",
		tests: ['src/lib/architecture.test.ts']
	},
	{
		name: 'a feature’s rules bring in 3D',
		file: 'src/lib/kit/watcher/index.ts',
		find: "export { huntLevel } from './hunt-level';",
		replace: "export { huntLevel } from './hunt-level';\nexport { WatcherEye } from './eye';",
		tests: ['src/lib/architecture.test.ts']
	},
	{
		name: 'the plain résumé loads the game',
		file: 'src/lib/resume/ResumeTerminal.svelte',
		find: "import { onMount, untrack } from 'svelte';",
		replace:
			"import { onMount, untrack } from 'svelte';\n\timport { experience } from '#lib/app';",
		tests: ['src/lib/architecture.test.ts']
	},
	{
		name: 'the eye never turns',
		file: 'src/lib/kit/stealth/sweep.ts',
		find: 'if (this.elapsed < SWEEP[sight]) return;',
		replace: 'return;',
		tests: ['src/lib/kit/stealth']
	},
	{
		name: 'a turn is never forgiven',
		file: 'src/lib/kit/stealth/sweep.ts',
		find: "return sight !== 'clear' && (this.before !== 'clear' || this.elapsed >= REACTION_GRACE);",
		replace: "return sight !== 'clear';",
		tests: ['src/lib/kit/stealth']
	},
	{
		name: 'resetting forgets the time already spent',
		file: 'src/lib/kit/stealth/sweep.ts',
		find: "\t\t\t\t\tthis.elapsed = 0;\n\t\t\t\t\treturn sight === 'clear'",
		replace: "\t\t\t\t\treturn sight === 'clear'",
		tests: ['src/lib/kit/stealth']
	},
	{
		name: 'skipping does nothing',
		file: 'src/lib/visit/story/story.ts',
		find: 'skip: () => this.skipping(),',
		replace: 'skip: () => {},',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the crew\u2019s tips never expire',
		file: 'src/lib/visit/story/tips.ts',
		find: 'if ((this.left -= Math.min(MAX_STEP, dt)) <= 0) return this.hush();',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the briefing can be skipped',
		file: 'src/lib/visit/blackout/game.ts',
		find: "proceed: () => 'fight'",
		replace: "proceed: () => 'review'",
		tests: ['src/lib/visit/blackout']
	},
	{
		name: 'a challenge never times out',
		file: 'src/lib/kit/watcher/watcher.ts',
		find: 'if (remaining <= 0) return this.failed();',
		replace: '',
		tests: ['src/lib/kit/watcher']
	},
	{
		name: 'a ghost is still challenged',
		file: 'src/lib/kit/watcher/watcher.ts',
		find: "if (ghost) this.phases.send({ type: 'escape' });",
		replace: '',
		tests: ['src/lib/kit/watcher']
	},
	{
		name: 'a trace can be dismissed',
		file: 'src/lib/kit/watcher/watcher.ts',
		find: '\t\t\t\t\t\ttick: () => {},\n\t\t\t\t\t\tdismiss: () => {},',
		replace: '\t\t\t\t\t\ttick: () => {},',
		tests: ['src/lib/kit/watcher']
	},
	{
		name: 'a busy child still takes its parent\u2019s events',
		file: 'src/lib/core/state-machine.ts',
		find: 'if (!this.started || this.busy) return false;',
		replace: 'if (!this.started) return false;',
		tests: ['src/lib/core']
	},
	{
		name: 'stopping a machine goes unannounced',
		file: 'src/lib/core/state-machine.ts',
		find: '\t\t\tthis.listeners.forEach((listener) => listener({ machine: this.id, from, to: this.initial }));\n',
		replace: '',
		tests: ['src/lib/core', 'src/lib/visit/blackout', 'src/lib/app']
	},
	{
		name: 'the stance never comes home',
		file: 'src/lib/app/world/character-controller.ts',
		find: "if (arrived) return 'home';",
		replace: '',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the gates can be clicked while standing',
		file: 'src/lib/app/world/host.ts',
		find: 'if (this.walker.standing) return undefined;',
		replace: '',
		tests: ['src/lib/app/world']
	},
	{
		name: 'a disposed world can come back',
		file: 'src/lib/app/world/lifecycle.ts',
		find: 'disposed: { to: [] }',
		replace: "disposed: { to: ['loading'] }",
		tests: ['src/lib/app/world']
	},
	{
		name: 'the arms swing together',
		file: 'src/lib/engine/viewmodel/pose.ts',
		find: 'deep + way * swing * 0.055',
		replace: 'deep + swing * 0.055',
		tests: ['src/lib/engine/viewmodel']
	},
	{
		name: 'the wrist stays up through a trip',
		file: 'src/lib/kit/wrist/serve.ts',
		find: "events.on('world.travelling', () => deck.away()),",
		replace: "events.on('world.travelling', () => {}),",
		tests: ['src/lib/kit/wrist']
	},
	{
		name: 'the arms are built from the fingertips',
		file: 'src/lib/engine/viewmodel/form.ts',
		find: 'along * build + FORM_JITTER',
		replace: '(1 - along) * build + FORM_JITTER',
		tests: ['src/lib/engine/viewmodel']
	},
	{
		name: 'the deck is on while the arm is still being built',
		file: 'src/lib/engine/viewmodel/presence.ts',
		find: "return { formed: this.since, length: build, power: 0, deck: 'off' };",
		replace: "return { formed: this.since, length: build, power: 0, deck: 'on' };",
		tests: ['src/lib/engine/viewmodel']
	},
	{
		name: 'the elbow comes into view',
		file: 'src/lib/engine/viewmodel/pose.ts',
		find: '0.62 + way * swing * 0.09',
		replace: '-0.3 + way * swing * 0.09',
		tests: ['src/lib/engine/viewmodel']
	},
	{
		name: 'the shot leaves the lower right again',
		file: 'src/lib/app/world/hud.ts',
		find: 'beams: shots.map((shot) => beamOf(view, shot, from))',
		replace: 'beams: shots.map((shot) => beamOf(view, shot, [84, 102]))',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the deck fires without aiming',
		file: 'src/lib/engine/viewmodel/acts.ts',
		find: 'aim: up,\n',
		replace: 'aim: 0,\n',
		tests: ['src/lib/engine/viewmodel']
	},
	{
		name: 'the hands point across at each other',
		file: 'src/lib/engine/viewmodel/pose.ts',
		find: '[-way * (tall ? 0.05 : 0.12) - swayX * 0.4',
		replace: '[-way * (tall ? 0.6 : 0.9) - swayX * 0.4',
		tests: ['src/lib/engine/viewmodel']
	},
	{
		name: 'a move cuts off the one before it at once, before it is seen',
		file: 'src/lib/engine/viewmodel/legs.ts',
		find: "if (e.name !== 'fall' && held(name))\n\t\t\t\t\t\treturn void (this.waiting = { name: e.name, seconds });",
		replace: '',
		tests: ['src/lib/engine/viewmodel/legs']
	},
	{
		name: 'the fall waits on a vault',
		file: 'src/lib/engine/viewmodel/legs.ts',
		find: "if (e.name !== 'fall' && held(name))",
		replace: 'if (held(name))',
		tests: ['src/lib/engine/viewmodel/legs']
	},
	{
		name: 'a move asked for too soon is never done',
		file: 'src/lib/engine/viewmodel/legs.ts',
		find: 'if (this.waiting && !held(name)) {',
		replace: 'if (false) {',
		tests: ['src/lib/engine/viewmodel/legs']
	},
	{
		name: "a move is run through at the chase's pace, in a blink",
		file: 'src/lib/visit/street/ways/moves.ts',
		find: 'return (move.seconds * length) / (span.reduce((a, b) => a + b, 0) || 1);',
		replace: 'return length / RUN_PACE;',
		tests: ['src/lib/visit/street/ways/moves']
	},
	{
		name: 'the eyes never go to what is coming',
		file: 'src/lib/visit/street/ways/moves.ts',
		find: 'weight: 0.5 * smooth(1 - away / LOOK_AHEAD)',
		replace: 'weight: 0',
		tests: ['src/lib/visit/street/ways/moves']
	},
	{
		name: 'a drop falls along a straight line',
		file: 'src/lib/visit/street/ways/moves.ts',
		find: 'return rise * (q * q - q) + 0.45 * bump(q) * (1 - q);',
		replace: 'return 0;',
		tests: ['src/lib/visit/street/ways/moves']
	},
	{
		name: 'a move over several stretches is told on each',
		file: 'src/lib/app/world/character-controller.ts',
		find: '(m) => m.at > this.stretch && m.at <= now',
		replace: '(m) => now >= m.at && now < m.at + (m.span ?? 1)',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'the feet run through a move at full pace',
		file: 'src/lib/app/world/character-controller.ts',
		find: 'feet.rate = (rates[Math.max(0, this.stretch)] ?? 1) * (reduced ? 4 : 1);',
		replace: 'feet.rate = reduced ? 4 : 1;',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'an arm act given its own time ignores it',
		file: 'src/lib/engine/viewmodel/acts.ts',
		find: 'this.speed = e.seconds ? ARM_LASTS[e.name] / e.seconds : 1;',
		replace: 'this.speed = 1;',
		tests: ['src/lib/engine/viewmodel/acts']
	},
	{
		name: 'the lure flings you before you have gone over the fence',
		file: 'src/lib/visit/story/chase.ts',
		find: "const fling = lure ? (secondsTo(way, 'drop') ?? 0) : undefined;",
		replace: 'const fling = lure ? 0 : undefined;',
		tests: ['src/lib/visit/story/story.test']
	},
	{
		name: 'what the terminal prints never reaches the deck',
		file: 'src/lib/kit/wrist/serve.ts',
		find: "events.on('terminal.printed', ({ kind, text }) => deck.echo(kind, text)),",
		replace: "events.on('terminal.printed', () => {}),",
		tests: ['src/lib/kit/wrist']
	},
	{
		name: 'a hit does not throw the arms back',
		file: 'src/lib/app/world/cues.ts',
		find: "hit: () => 'reel',",
		replace: 'hit: () => undefined,',
		tests: ['src/lib/app/world']
	},
	{
		name: 'a second scan starts over the first',
		file: 'src/lib/kit/identity/verify.ts',
		find: '\t\t\t\trequest: () => {},',
		replace: "\t\t\t\trequest: () => 'idle',",
		tests: ['src/lib/kit/identity']
	},
	{
		name: 'a ledger shard keeps two members in one zone',
		file: 'src/lib/sims/topology/topology.ts',
		find: 'for (const zone of EAST_ZONES) {\n\t\t\t\tconst id',
		replace:
			"for (const zone of service.shards ? (['a', 'a', 'c'] as const) : EAST_ZONES) {\n\t\t\t\tconst id",
		tests: ['src/lib/sims/topology']
	},
	{
		name: 'a street carries no dependency',
		file: 'src/lib/sims/topology/topology.ts',
		find: "{ from: 'cache', to: 'ledger', kind: 'street' },",
		replace:
			"{ from: 'cache', to: 'ledger', kind: 'street' },\n\t{ from: 'ingress', to: 'ledger', kind: 'street' },",
		tests: ['src/lib/sims/topology']
	},
	{
		name: 'the west region can be walked into without the Blackout',
		file: 'src/lib/sims/topology/topology.ts',
		find: "{ between: ['bridgehead', 'west-bank'], blackoutOnly: true }",
		replace: "{ between: ['bridgehead', 'west-bank'] }",
		tests: ['src/lib/sims/topology']
	},
	{
		name: 'a section’s building is cut off from the harbour',
		file: 'src/lib/sims/topology/topology.ts',
		find: "{ between: ['canals', 'derived-yards'] },",
		replace: '',
		tests: ['src/lib/sims/topology']
	},
	{
		name: 'the map opens twice',
		file: 'src/lib/sims/topology/view.ts',
		find: "open: { to: ['closed'], on: { close: () => 'closed' } }",
		replace:
			"open: { to: ['closed', 'open'], on: { close: () => 'closed', open: () => 'open' } }",
		tests: ['src/lib/sims/topology']
	},
	{
		name: 'a set forgets an add that raced a remove',
		file: 'src/lib/sims/system/merge.ts',
		find: 'tags.some((t) => !set.removed.includes(t))',
		replace: 'tags.every((t) => !set.removed.includes(t))',
		tests: ['src/lib/sims/system/merge']
	},
	{
		name: 'counters add copies instead of taking the larger',
		file: 'src/lib/sims/system/merge.ts',
		find: 'out[n] = Math.max(a[n] ?? 0, b[n] ?? 0);',
		replace: 'out[n] = (a[n] ?? 0) + (b[n] ?? 0);',
		tests: ['src/lib/sims/system/merge']
	},
	{
		name: 'documents keep versions that were replaced',
		file: 'src/lib/sims/system/merge.ts',
		find: 'if (all.some((o) => o !== s && descends(o.vv, s.vv) && !sameVv(o.vv, s.vv))) continue;',
		replace: '',
		tests: ['src/lib/sims/system/merge']
	},
	{
		name: 'a zone cut still lets messages through',
		file: 'src/lib/sims/system/network.ts',
		find: 'if (pa.zone !== pb.zone && (this.isolated.has(pa.zone) || this.isolated.has(pb.zone)))\n\t\t\treturn false;',
		replace: '',
		tests: ['src/lib/sims/system/cluster']
	},
	{
		name: 'a message to a dead machine is delivered',
		file: 'src/lib/sims/system/network.ts',
		find: 'return due.filter((p) => !p.lost && this.isUp(p.to) && this.reachable(p.from, p.to));',
		replace: 'return due.filter((p) => !p.lost);',
		tests: ['src/lib/sims/system/cluster']
	},
	{
		name: 'a crash keeps what was in memory',
		file: 'src/lib/sims/system/cluster.ts',
		find: 'this.actors.get(id)?.restart?.(this.contextOf(id));',
		replace: '',
		tests: ['src/lib/sims/system/cluster']
	},
	{
		name: 'a write is acknowledged before it is committed',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'this.group.propose(ctx, id, {\n\t\t\tkey: op.key,',
		replace:
			"ctx.send(from, { type: 'res', id, ok: true });\n\t\tthis.group.propose(ctx, id, {\n\t\t\tkey: op.key,",
		tests: ['src/lib/sims/system/city.test', 'src/lib/sims/system/services.test']
	},
	{
		name: 'a follower answers a read that must be from the leader',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'if (strong && !this.group.leadingNow(ctx.now)) {',
		replace: 'if (false) {',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a repeated write is not recognised',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'if (this.applied.has(id)) {',
		replace: 'if (false) {',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a write leaves no message in the outbox',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'this.outbox.push({ id, key, write, datum, at, poison });',
		replace: '',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'the log keeps a repeated event again',
		file: 'src/lib/sims/system/services/log.ts',
		find: 'if (this.group.has(event.id)) {',
		replace: 'if (false) {',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a lease is given to a second holder while held',
		file: 'src/lib/sims/system/services/control.ts',
		find: 'if (held && held.expires > ask.at && held.holder !== ask.who) granted = false;',
		replace: 'if (false) granted = false;',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a lease passed on keeps its epoch',
		file: 'src/lib/sims/system/services/control.ts',
		find: '(held?.epoch ?? 0) + 1',
		replace: '(held?.epoch ?? 1)',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a store takes work from a holder that has been replaced',
		file: 'src/lib/sims/system/services/derived.ts',
		find: 'if (epoch < fence) return reply(this.next.get(partition) ?? 0, true);',
		replace: '',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a store takes a record that leaves a gap',
		file: 'src/lib/sims/system/services/derived.ts',
		find: 'if (record.offset !== next) break;',
		replace: '',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a store applies a malformed record',
		file: 'src/lib/sims/system/services/derived.ts',
		find: 'if (event.poison) return;',
		replace: '',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'bulk work is shed last',
		file: 'src/lib/sims/system/services/gateway.ts',
		find: 'shedAt: { bulk: 0.6, normal: 0.85, critical: 1 }',
		replace: 'shedAt: { bulk: 1, normal: 0.85, critical: 0.6 }',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a retry uses a new id',
		file: 'src/lib/sims/system/services/gateway.ts',
		find: 'ctx.send(job.to, job.req);',
		replace: 'ctx.send(job.to, { ...job.req, id: `${job.req.id}+` });',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'retries all arrive together',
		file: 'src/lib/sims/system/services/gateway.ts',
		find: 'const wait = ctx.random() * Math.min(',
		replace: 'const wait = 1 * Math.min(',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a failing instance is never given up on',
		file: 'src/lib/sims/system/services/gateway.ts',
		find: 'breakAfter: 5,',
		replace: 'breakAfter: 5000,',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a hot key is read once for each reader',
		file: 'src/lib/sims/system/services/cache.ts',
		find: 'if (flight) {',
		replace: 'if (false) {',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'every entry expires together',
		file: 'src/lib/sims/system/services/cache.ts',
		find: '(1 - CACHE.jitter / 2 + ctx.random() * CACHE.jitter)',
		replace: '1',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'an old answer is never served',
		file: 'src/lib/sims/system/services/cache.ts',
		find: 'if (old) {',
		replace: 'if (false) {',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a written key stays in the caches',
		file: 'src/lib/sims/system/services/cache.ts',
		find: 'this.entries.delete(message.key);',
		replace: '',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'the edge takes everything',
		file: 'src/lib/sims/system/services/ingress.ts',
		find: 'if (this.tokens[priority] < 1) {',
		replace: 'if (this.tokens[priority] < -1e9) {',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'the edge retries under a new id',
		file: 'src/lib/sims/system/services/ingress.ts',
		find: "ctx.send(to, {\n\t\t\ttype: 'req',\n\t\t\tid,",
		replace: "ctx.send(to, {\n\t\t\ttype: 'req',\n\t\t\tid: `${id}+`,",
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'the caches are not told a write happened',
		file: 'src/lib/sims/system/services/platform.ts',
		find: "for (const cache of idsOf('cache'))",
		replace: 'for (const cache of [] as string[])',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a write is retried under a new id',
		file: 'src/lib/sims/system/services/platform.ts',
		find: "const id = req.op.kind === 'write' ? req.id : `${this.self}/${this.n++}`;",
		replace: 'const id = `${this.self}/${this.n++}`;',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a malformed record is never set aside',
		file: 'src/lib/sims/system/services/pump.ts',
		find: 'attempts: 3,',
		replace: 'attempts: 3000,',
		tests: ['src/lib/sims/system/services.test', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a new leader need not hold what was committed',
		file: 'src/lib/sims/system/safety.ts',
		find: 'missing < 0,',
		replace: 'true,',
		tests: ['src/lib/sims/system/safety']
	},
	{
		name: 'two leaders in one term go unnoticed',
		file: 'src/lib/sims/system/safety.ts',
		find: '!other || other === node.id,',
		replace: 'true,',
		tests: ['src/lib/sims/system/safety']
	},
	{
		name: 'an alert for failing requests never fires',
		file: 'src/lib/sims/system/alerts.ts',
		find: 'if (now.errorRate > SLO.errors)',
		replace: 'if (false)',
		tests: ['src/lib/sims/system/alerts']
	},
	{
		name: 'the audit never finds a lost acknowledgement',
		file: 'src/lib/sims/system/audit.ts',
		find: 'city.env.safety.has(`ledger-${shard}`, w.id)',
		replace: 'true',
		tests: ['src/lib/sims/system/audit']
	},
	{
		name: 'a slot is moved without its data',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'const data: [string, Datum][] = [...this.store].filter(([key]) => slotOf(key) === slot);',
		replace: 'const data: [string, Datum][] = [];',
		tests: ['src/lib/sims/system/rebalance']
	},
	{
		name: 'a write repeated after its slot moved is taken twice',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'const ids: [string, string][] = [...this.applied].filter(([, key]) => slotOf(key) === slot);',
		replace: 'const ids: [string, string][] = [];',
		tests: ['src/lib/sims/system/rebalance']
	},
	{
		name: 'the old shard keeps a slot it handed over',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'this.owned.delete(data.slot);',
		replace: '',
		tests: ['src/lib/sims/system/rebalance']
	},
	{
		name: 'the old shard forgets where a slot went',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'this.movedTo.set(data.slot, data.to);',
		replace: '',
		tests: ['src/lib/sims/system/rebalance']
	},
	{
		name: 'a move lets go before the data has landed',
		file: 'src/lib/sims/system/services/rebalance.ts',
		find: "freeze: 'handoff',",
		replace: "freeze: 'release',",
		tests: ['src/lib/sims/system/rebalance']
	},
	{
		name: 'a write goes on being taken while its slot is frozen',
		file: 'src/lib/sims/system/services/ledger.ts',
		find: 'serves = (slot: number) => this.owned.has(slot) && !this.frozen.has(slot);',
		replace: 'serves = (slot: number) => this.owned.has(slot);',
		tests: ['src/lib/sims/system/rebalance', 'src/lib/sims/system/city.test']
	},
	{
		name: 'a job finished by a machine that lost it is accepted',
		file: 'src/lib/sims/system/services/orchestrator.ts',
		find: 'return !!job && !job.done && job.node === node && job.epoch === epoch;',
		replace: 'return !!job && !job.done;',
		tests: ['src/lib/sims/system/orchestrator']
	},
	{
		name: 'a silent machine is never marked NotReady',
		file: 'src/lib/sims/system/services/orchestrator.ts',
		find: 'const ready = !silent.has(id);',
		replace: 'const ready = true;',
		tests: ['src/lib/sims/system/orchestrator']
	},
	{
		name: 'a new leader judges the fleet before it has heard anyone',
		file: 'src/lib/sims/system/services/orchestrator.ts',
		find: 'if (now - since < ORCH.grace) return [];',
		replace: '',
		tests: ['src/lib/sims/system/orchestrator']
	},
	{
		name: 'the last instance of a service can be cordoned',
		file: 'src/lib/sims/system/services/orchestrator.ts',
		find: 'return others.length ? undefined : `no other ${service} would be left serving`;',
		replace: 'return undefined;',
		tests: ['src/lib/sims/system/orchestrator']
	},
	{
		name: 'a cordoned machine still takes work',
		file: 'src/lib/sims/system/services/agent.ts',
		find: "if (!this.cordoned || message.type !== 'req') return false;",
		replace: 'if (true) return false;',
		tests: ['src/lib/sims/system/orchestrator']
	},
	{
		name: 'a job is placed on a machine that is not ready',
		file: 'src/lib/sims/system/services/orchestrator.ts',
		find: 'n.ready && !n.cordoned && !silent.has(id) &&',
		replace: '!n.cordoned &&',
		tests: ['src/lib/sims/system/orchestrator']
	},
	{
		name: 'the tower’s eye is not drawn',
		file: 'src/lib/kit/watcher/eye.ts',
		find: 'const drawn = host?.drawn === true;',
		replace: 'const drawn = false;',
		tests: ['src/lib/kit/watcher/eye']
	},
	{
		name: 'the visitor waits inside a door',
		file: 'src/lib/visit/city/metropolis/nav.ts',
		find: 'return [x - BACK_FROM_DOOR, y - 10, z];',
		replace: 'return [x, y - 10, z];',
		tests: ['src/lib/visit/city/metropolis/portals', 'src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'two doors take the same colour',
		file: 'src/lib/visit/city/metropolis/portals.ts',
		find: 'export const seedOfDoor = (section: string) => (DOORS.indexOf(section) + 0.5) / DOORS.length;',
		replace: 'export const seedOfDoor = (section: string) => 0.1;',
		tests: ['src/lib/visit/city/metropolis/portals']
	},
	{
		name: 'a door has no mouth',
		file: 'src/lib/visit/city/metropolis/portals.ts',
		find: 'about: { half: [8, 8], round: true },',
		replace: 'about: { half: [0, 0], round: true },',
		tests: ['src/lib/visit/city/metropolis/portals']
	},
	{
		name: 'a door hangs inside its building',
		file: 'src/lib/visit/city/metropolis/portals.ts',
		find: 'export const STANDOFF = 16;',
		replace: 'export const STANDOFF = -6;',
		tests: ['src/lib/visit/city/metropolis/portals']
	},
	{
		name: 'the world never comes undone going through a door',
		file: 'src/lib/engine/scene/transition.ts',
		find: ': smoothstep(0.02, emptied - 0.05, elapsed);',
		replace: ': 0;',
		tests: ['src/lib/engine/scene/transition']
	},
	{
		name: 'the way into the world has no voxel tunnel',
		file: 'src/lib/app/world/warp.ts',
		find: 'this.inbound = { elapsed: 0, realm, lit: false };',
		replace: 'void 0;',
		tests: ['src/lib/app/world/host']
	},
	{
		name: 'it rains in the tunnel',
		file: 'src/lib/app/world/warp.ts',
		find: 'realm.dry?.(!done);',
		replace: '',
		tests: ['src/lib/app/world/host']
	},
	{
		name: 'rain shows over the arcade ceiling',
		file: 'src/lib/visit/arcade/arcade-set.ts',
		find: 'ROOM.ceiling + DRY.over',
		replace: 'ROOM.ceiling',
		tests: ['src/lib/visit/arcade/arcade-set']
	},
	{
		name: 'a door is an ordinary jump',
		file: 'src/lib/app/world/warp.ts',
		find: 'portal: !!from.chaos && !!to.chaos',
		replace: 'portal: false',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the old world is left undone behind the camera',
		file: 'src/lib/app/world/warp.ts',
		find: 'jump.from.chaos?.(0, plan.out.position, 0);',
		replace: '',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the terminal leaves for the plain résumé without asking',
		file: 'src/lib/kit/shell/commands.ts',
		find: "host.confirm('leave this terminal for the plain résumé page?', () => {",
		replace: "((q: string, go: () => void) => go())('', () => {",
		tests: ['src/lib/kit/shell/commands']
	},
	{
		name: 'the résumé page goes to the game without asking',
		file: 'src/lib/resume/resume-commands.ts',
		find: "host.confirm('leave this page for the interactive terminal version?', host.hack)",
		replace: 'host.hack()',
		tests: ['src/lib/resume/resume-commands']
	},
	{
		name: 'anything typed is taken for a yes',
		file: 'src/lib/kit/shell/confirm.ts',
		find: "if (word === 'y' || word === 'yes') {",
		replace: 'if (true) {',
		tests: ['src/lib/kit/shell/session', 'src/lib/kit/shell/commands']
	},
	{
		name: 'cd ~/resume leaves without asking',
		file: 'src/lib/kit/shell/commands.ts',
		find: 'leave: { resume: leaveForResume }',
		replace: 'leave: { resume: host.resume }',
		tests: ['src/lib/kit/shell/commands']
	},
	{
		name: 'cd ~/hack is allowed in the game',
		file: 'src/lib/kit/shell/shell-nav.ts',
		find: 'return host.leave?.[way]\n',
		replace: 'return true\n',
		tests: ['src/lib/kit/shell/commands']
	},
	{
		name: 'a pod ignores whether its machine is up',
		file: 'src/lib/visit/city/metropolis/pods.ts',
		find: 'm.up && m.lit ? 1 : 0.04,',
		replace: 'm.lit ? 1 : 0.04,',
		tests: ['src/lib/visit/city/metropolis/pods']
	},
	{
		name: 'two machines share a pod’s state',
		file: 'src/lib/visit/city/metropolis/pods.ts',
		find: 'export const seedOfPod = (index: number) => (index + 0.5) / POD_SLOTS;',
		replace:
			'export const seedOfPod = (index: number) => (Math.floor(index / 2) + 0.5) / POD_SLOTS;',
		tests: ['src/lib/visit/city/metropolis/pods']
	},
	{
		name: 'a door is also a pod',
		file: 'src/lib/visit/city/metropolis/pods.ts',
		find: 'return BUILDINGS.filter((b) => !doors.includes(b.machine));',
		replace: 'return BUILDINGS.filter((b) => b.machine.length > 0);',
		tests: ['src/lib/visit/city/metropolis/pods']
	},
	{
		name: 'the pods’ table of states is never sent',
		file: 'src/lib/engine/voxels/lattice-skin.ts',
		find: 'if (this.engine && this.stateBuffer) updateStorageBuffer(this.engine, this.stateBuffer, states);',
		replace: '',
		tests: ['src/lib/engine/voxels/lattice-skin']
	},
	{
		name: 'the frame counter counts the wrong window',
		file: 'src/lib/kit/shell/fps.ts',
		find: 'const fps = (this.frames * 1000) / elapsed;',
		replace: 'const fps = (this.frames * 500) / elapsed;',
		tests: ['src/lib/kit/shell/fps']
	},
	{
		name: 'a slow game is called good',
		file: 'src/lib/kit/shell/fps.ts',
		find: "export const toneOf = (fps: number): Tone => (fps >= 50 ? 'good' : fps >= 30 ? 'warn' : 'bad');",
		replace: "export const toneOf = (fps: number): Tone => 'good';",
		tests: ['src/lib/kit/shell/fps']
	},
	{
		name: 'the clouds sink to the rooftops',
		file: 'src/lib/visit/city/metropolis/skyline/spires.ts',
		find: 'y: 300 + next() * 240,',
		replace: 'y: 60 + next() * 100,',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'a way runs through a ward’s spire',
		file: 'src/lib/visit/city/metropolis/wards/streets.ts',
		find: 'export const CLEAR = 30;',
		replace: 'export const CLEAR = 0;',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'skipping a trip through a door does nothing',
		file: 'src/lib/app/world/warp.ts',
		find: 'jump.elapsed = Math.max(jump.elapsed, durationOf(PORTAL_TIMING) - SKIPPED_TAIL);',
		replace: 'void 0;',
		tests: ['src/lib/app/world']
	},
	{
		name: 'a street shows no traffic however busy',
		file: 'src/lib/visit/city/metropolis/wards/streets.ts',
		find: ': 0.3 + 0.7 * Math.min(1, m.rate / BUSIEST);',
		replace: ': 0.3;',
		tests: ['src/lib/visit/city/metropolis/wards/streets']
	},
	{
		name: 'a refusal does not heat a street',
		file: 'src/lib/visit/city/metropolis/wards/streets.ts',
		find: 'Math.min(0.6, m.failures * 0.25)',
		replace: '0',
		tests: ['src/lib/visit/city/metropolis/wards/streets']
	},
	{
		name: 'the heartbeat never fades',
		file: 'src/lib/visit/city/metropolis/pods.ts',
		find: 'm.up ? Math.max(0, 1 - m.sinceBeat / 0.9) ** 2 : 0,',
		replace: 'm.up ? 1 : 0,',
		tests: ['src/lib/visit/city/metropolis/pods']
	},
	{
		name: 'a moving slot stays where it was',
		file: 'src/lib/visit/city/metropolis/slots.ts',
		find: 'targets[move.slot] = at as Vec3Tuple;',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/slots']
	},
	{
		name: 'traffic is counted in the wrong wards',
		file: 'src/lib/sims/system/telemetry.ts',
		find: 'const [a, b] = [machineOf(from).ward, machineOf(to).ward];',
		replace: 'const [a, b] = [machineOf(from).ward, machineOf(from).ward];',
		tests: ['src/lib/sims/system/telemetry']
	},
	{
		name: 'a traced request is lost at the cache',
		file: 'src/lib/sims/system/services/cache.ts',
		find: 'trace: flight.trace',
		replace: 'trace: undefined',
		tests: ['src/lib/sims/system/telemetry']
	},
	{
		name: 'the map calls a dead machine well',
		file: 'src/lib/sims/system/live.ts',
		find: 'state: !this.isUp(m.id)',
		replace: 'state: false',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the world is drawn in coming out instead of thrown away',
		file: 'src/lib/engine/scene/transition.ts',
		find: 'push: swapped ? 0 : out ? 1 : 0,',
		replace: 'push: 0,',
		tests: ['src/lib/engine/scene/transition']
	},
	{
		name: 'the light never fills the view',
		file: 'src/lib/engine/scene/transition.ts',
		find: 'smoothstep(lightOn, cut, elapsed) ** 2',
		replace: '0 * smoothstep(lightOn, cut, elapsed) ** 2',
		tests: ['src/lib/engine/scene/transition']
	},
	{
		name: 'the tunnel has no lightning',
		file: 'src/lib/engine/voxels/wormhole.ts',
		find: 'for (let b = 0; b < 12; b++) {',
		replace: 'for (let b = 0; b < 0; b++) {',
		tests: ['src/lib/engine/voxels/wormhole']
	},
	{
		name: 'the tunnel is lit from the wrong side',
		file: 'src/lib/engine/scene/wormhole.ts',
		find: 'const right = norm3(cross3([0, 1, 0], forward));',
		replace: 'const right = norm3(cross3([0, 0, 1], forward));',
		tests: ['src/lib/engine/voxels/wormhole']
	},
	{
		name: 'a dropped beat silences the next jukebox track',
		file: 'src/lib/kit/audio/engine.ts',
		find: 'this.droppedUntil = 0;\n',
		replace: '\n',
		tests: ['src/lib/kit/audio/engine']
	},
	{
		name: 'a kill makes no bolt',
		file: 'src/lib/app/sound.ts',
		find: "{ effect: 'zap', after: 0 },",
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'a crack sounds like an attack, not an explosion',
		file: 'src/lib/kit/audio/family.ts',
		find: "crack: { family: 'explosion', size: 0.5 }",
		replace: "crack: { family: 'attack', size: 0.5 }",
		tests: ['src/lib/kit/audio/audio']
	},
	{
		name: 'the arcade keeps the street’s bed under its own mix',
		file: 'src/lib/app/locale.ts',
		find: "if (place === 'arcade') return 'quiet';",
		replace: "if (place === 'arcade') return 'street';",
		tests: ['src/lib/app/locale']
	},
	{
		name: 'a soft machine is as loud as a hall',
		file: 'src/lib/visit/arcade/sounds.ts',
		find: 'gain: at.gain * BEDS[name].level * scale,',
		replace: 'gain: at.gain * scale,',
		tests: ['src/lib/visit/arcade/sounds']
	},
	{
		name: 'the boom comes before the light',
		file: 'src/lib/kit/audio/warp.ts',
		find: 'const hit = m.cut;',
		replace: 'const hit = m.lightOn;',
		tests: ['src/lib/kit/audio/warp']
	},
	{
		name: 'the lightning cracks outside the wormhole',
		file: 'src/lib/kit/audio/warp.ts',
		find: 'const at = m.formed + random() * (before - m.formed - 0.2);',
		replace: 'const at = random() * m.total;',
		tests: ['src/lib/kit/audio/warp']
	},
	{
		name: 'the warp rises when it should fall',
		file: 'src/lib/kit/audio/warp.ts',
		find: 'from: out ? 3600 : 400,\n		to: out ? 380 : 4200,',
		replace: 'from: 400,\n		to: 4200,',
		tests: ['src/lib/kit/audio/warp']
	},
	{
		name: 'a trip through a door plays the old whoosh',
		file: 'src/lib/app/sound.ts',
		find: "if (!portal) return sound.play('travel');",
		replace: "if (true) return sound.play('travel');",
		tests: ['src/lib/app/sound']
	},
	{
		name: 'a trip cut short keeps playing',
		file: 'src/lib/app/sound.ts',
		find: 'warping.trip?.stop();',
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the old world is left showing through the tunnel',
		file: 'src/lib/app/world/warp.ts',
		find: 'jump.from.setActive(false);',
		replace: '',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the tunnel forms while the world is still there',
		file: 'src/lib/engine/scene/transition.ts',
		find: 'const rise = smoothstep(emptied, formed, elapsed);',
		replace: 'const rise = smoothstep(0, formed, elapsed);',
		tests: ['src/lib/engine/scene/transition']
	},
	{
		name: 'the arrival follows on without a breath of quiet',
		file: 'src/lib/kit/audio/warp.ts',
		find: 'const hush = 0.12;',
		replace: 'const hush = -2;',
		tests: ['src/lib/kit/audio/warp']
	},
	{
		name: 'the ways ignore the pods and doors',
		file: 'src/lib/visit/city/metropolis/nav.ts',
		find: '[...allPodCells(), ...portalCells()].forEach(put);',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/nav']
	},
	{
		name: 'the visitor arrives before it has got there',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: 'if (where.done || this.travelled >= this.total) this.arrive();',
		replace: 'if (where.done || this.travelled >= this.total * 0.5) this.arrive();',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'a ride can be stopped half way',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: "if (this.state !== 'walking' || !this.goal) return false;",
		replace: 'if (!this.goal) return false;',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'the visitor walks backwards',
		file: 'src/lib/kit/waypoints/legs.ts',
		find: 'heading: Math.atan2(b[0] - a[0], b[2] - a[2]),',
		replace: 'heading: Math.atan2(a[0] - b[0], a[2] - b[2]),',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'enter goes in at any place',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: "return there?.kind === 'door'",
		replace: 'return there',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the last step is not the goal of a puzzle',
		file: 'src/lib/kit/puzzle/puzzle.ts',
		find: "this.spec.steps.at(-1)!.done(this.world)\n			? 'solved'",
		replace: "false\n			? 'solved'",
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'the way is open before the puzzle is solved',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'if (!shut.length) return undefined;',
		replace: 'return undefined;',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a disk mounted in the wrong place solves the causeway',
		file: 'src/lib/visit/city/hub/chapters.ts',
		find: "w.mounted('/dev/causeway', '/mnt/causeway')",
		replace: "w.mounted('/dev/causeway')",
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'skip works when there is nothing to skip',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: "if (!c || !this.chapter.is('here', 'investigating'))",
		replace: 'if (!c)',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'every tile of the way stands at once',
		file: 'src/lib/visit/city/metropolis/terrain.ts',
		find: '(g.whole || (tile.d >= g.player - TERRAIN.behind && tile.d <= g.player + TERRAIN.ahead))',
		replace: 'true',
		tests: ['src/lib/visit/city/metropolis/terrain']
	},
	{
		name: 'a tile rises the instant it is called',
		file: 'src/lib/visit/city/metropolis/terrain.ts',
		find: 'const k = dt / TERRAIN.rise;',
		replace: 'const k = 1;',
		tests: ['src/lib/visit/city/metropolis/terrain']
	},
	{
		name: 'the head turns the camera round its target in first person',
		file: 'src/lib/engine/cameras/director.ts',
		find: '		position,\n		target: [\n			position[0] + Math.cos(heading)',
		replace:
			'		position: [position[0] + 1, position[1], position[2]],\n		target: [\n			position[0] + Math.cos(heading)',
		tests: ['src/lib/engine/cameras/director']
	},
	{
		name: 'the journey is never told the visitor has arrived',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: 'journey?.arrived(node);',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the next chapter never begins',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: "next: () => (CHAPTERS[this.index] ? 'here' : undefined)",
		replace: 'next: () => undefined',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a way past a shut chapter is not noticed',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'const shut = crossings(from, to).filter((c) => !this.opened(c));',
		replace: 'const shut = crossings(from, to).filter(() => false);',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'any port answers a knock',
		file: 'src/lib/visit/city/hub/box.ts',
		find: "if (port === GATEWAY_PORT && this.active.has('gateway')) {",
		replace: "if (this.active.has('gateway')) {",
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a unit starts without what it requires',
		file: 'src/lib/visit/city/hub/box.ts',
		find: 'if (missing.length)',
		replace: 'if (false)',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'one replica is enough for the ledger',
		file: 'src/lib/visit/city/hub/chapters.ts',
		find: 'w.quorum() >= 2',
		replace: 'w.quorum() >= 1',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'the canal is eased with the relay still running',
		file: 'src/lib/visit/city/hub/chapters.ts',
		find: "done: (w: HubBox) => !w.stuck && !w.active.has('producer'),",
		replace: 'done: (w: HubBox) => !w.stuck,',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a restart does not unstick the consumer',
		file: 'src/lib/visit/city/hub/box.ts',
		find: "if (verb === 'restart' && name === 'consumer') this.stuck = false;",
		replace: '',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a replay does not bring the index to the head',
		file: 'src/lib/visit/city/hub/box.ts',
		find: 'this.applied = INDEX.head;',
		replace: 'this.applied = start;',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a key anyone can read is accepted',
		file: 'src/lib/visit/city/hub/box.ts',
		find: "if (mode !== '600' && mode !== '400')",
		replace: 'if (false)',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'wards are packed on top of each other',
		file: 'src/lib/visit/city/metropolis/plan.ts',
		find: 'export const PITCH = { x: 200, z: 176 } as const;',
		replace: 'export const PITCH = { x: 40, z: 176 } as const;',
		tests: ['src/lib/visit/city/metropolis/plan']
	},
	{
		name: 'a machine is drawn in the wrong zone colour',
		file: 'src/lib/visit/city/metropolis/pods.ts',
		find: 'b: 1 / 3,',
		replace: 'b: 0.9,',
		tests: ['src/lib/visit/city/metropolis/pods']
	},
	{
		name: 'losing a zone loses nothing',
		file: 'src/lib/sims/system/live.ts',
		find: 'world.killZone(zone);',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'one frame can run the city for ever',
		file: 'src/lib/sims/system/live.ts',
		find: 'const MAX_FRAME = 0.1;',
		replace: 'const MAX_FRAME = 100;',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the fight can start during the opening',
		file: 'src/lib/app/game.ts',
		find: "on: { storyOver: () => (story.active ? undefined : 'explore') }",
		replace: "on: { storyOver: () => (story.active ? undefined : 'explore'), cinematic }",
		tests: ['src/lib/app/game']
	},
	{
		name: 'a stale end-of-fight closes the new fight',
		file: 'src/lib/app/game.ts',
		find: "fightOver: () => (blackout.open ? undefined : 'explore')",
		replace: "fightOver: () => 'explore'",
		tests: ['src/lib/app/game']
	},
	{
		name: 'a door in the ward is not getting there',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'const reached = ward === landmark(c.to).ward;',
		replace: 'const reached = node === c.to;',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'the summit is just another plaza',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: "kind === 'summit' ? 'finale' : 'chapter'",
		replace: "'chapter'",
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a building is pointed out every time',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'if (this.shown.has(section) || ',
		replace: 'if (',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'a ghost hears every way it went past rise',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'if (this.behind) return;',
		replace: '',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'the tower can be climbed from anywhere',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: "if (body.node !== 'plaza:tower')",
		replace: 'if (!body)',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the signal never goes quiet',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: 'if (signal && landmark(node).ward === signal.to) sound(undefined);',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the signal runs along the last street, not the first',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: 'const to = wayTo(from, goal)![0];',
		replace: 'const to = wayTo(from, goal)!.at(-1)!;',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the ground stays up in front of a door',
		file: 'src/lib/visit/city/metropolis/terrain.ts',
		find: '!g.aside &&',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/terrain']
	},
	{
		name: 'waiting at a door sinks nothing',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'rising[way].aside = true;',
		replace: 'rising[way].aside = false;',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'the ways have sunk when seen from the summit',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'for (const way of this.waves.keys()) rising[way].whole = true;',
		replace: '',
		tests: ['src/lib/visit/city/hub/hub']
	},
	{
		name: 'dust is built as whole cells',
		file: 'src/lib/engine/voxels/latticed.ts',
		find: 'if (isDust(v)) continue;',
		replace: '',
		tests: ['src/lib/engine/voxels/latticed']
	},
	{
		name: 'blocks that touch leave holes in a place',
		file: 'src/lib/engine/voxels/latticed.ts',
		find: 'const half = size / FILLED / 2;',
		replace: 'const half = size / 4;',
		tests: ['src/lib/engine/voxels/latticed']
	},
	{
		name: 'a raised arm loses its cells to the resting one',
		file: 'src/lib/engine/voxels/latticed.ts',
		find: 'apart.includes(group) ? new Cells() : shared',
		replace: 'shared',
		tests: ['src/lib/engine/voxels/latticed']
	},
	{
		name: 'a cell reads a group as its colour',
		file: 'src/lib/engine/voxels/latticed.ts',
		find: 'kind: c.kind + groups',
		replace: 'kind: c.kind',
		tests: ['src/lib/engine/voxels/latticed']
	},
	{
		name: 'a place never tells its shader what changed',
		file: 'src/lib/engine/voxels/place-skin.ts',
		find: 'if (this.changed) this.skin.setStates(this.table);',
		replace: '',
		tests: ['src/lib/visit/city/places']
	},
	{
		name: 'hidden files show before they are turned up',
		file: 'src/lib/visit/city/places/place-realm.ts',
		find: 'this.heat.get(path) ?? 0, this.present(path));',
		replace: 'this.heat.get(path) ?? 0, true);',
		tests: ['src/lib/visit/city/places']
	},
	{
		name: 'the labels of a place stay small',
		file: 'src/lib/visit/city/places/place-realm.ts',
		find: 'at: this.grown(marker.at)',
		replace: 'at: marker.at',
		tests: ['src/lib/visit/city/places']
	},
	{
		name: 'spires grow inside a place',
		file: 'src/lib/engine/voxels/surroundings.ts',
		find: 'around(i, SURROUNDINGS.spires, 1.35, SURROUNDINGS.reach)',
		replace: 'around(i, SURROUNDINGS.spires, 0.2, 0.9)',
		tests: ['src/lib/engine/voxels/latticed']
	},
	{
		name: 'a speaker keeps both arms down as well',
		file: 'src/lib/visit/later/safehouse.ts',
		find: 'this.cells.setGroup(resting, 0, !speaking);',
		replace: 'this.cells.setGroup(resting, 0, true);',
		tests: ['src/lib/visit/later/safehouse']
	},
	{
		name: 'the pulses of a dead way still burn',
		file: 'src/lib/visit/city/metropolis/wards/streets.ts',
		find: 'm.alive ? 3 + 4 * m.heat : 0.03',
		replace: '3 + 4 * m.heat',
		tests: ['src/lib/visit/city/metropolis/wards/streets']
	},
	{
		name: 'the Edge stand is not stepped back, so its bays fall out of frame',
		file: 'src/lib/visit/city/metropolis/wards/edge-town.ts',
		find: 'const STAND_BACK = 40;',
		replace: 'const STAND_BACK = 0;',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'the Canals stand is not stepped back, so its channels fall out of frame',
		file: 'src/lib/visit/city/metropolis/wards/canal-town.ts',
		find: 'const STAND_BACK = 40;',
		replace: 'const STAND_BACK = 0;',
		tests: ['src/lib/visit/city/metropolis/wards/towns']
	},
	{
		name: 'an ambush is sprung in the safe spell',
		file: 'src/lib/kit/watcher/watcher.ts',
		find: 'if (ghost || traced || encounter || this.grace > 0) return false;',
		replace: 'if (ghost || traced || encounter) return false;',
		tests: ['src/lib/kit/watcher/watcher']
	},
	{
		name: 'the other ways out of an ambush are refused',
		file: 'src/lib/kit/watcher/watcher.ts',
		find: 'if (encounter.also.includes(typed)) {',
		replace: 'if (false) {',
		tests: ['src/lib/kit/watcher/watcher']
	},
	{
		name: 'less motion still gets a clock',
		file: 'src/lib/kit/watcher/watcher.ts',
		find: 'limit: timed ? timeLimit(phrase) : Infinity',
		replace: 'limit: timeLimit(phrase)',
		tests: ['src/lib/kit/watcher/watcher']
	},
	{
		name: 'a frozen visitor walks on',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: 'if (!this.goal || this.frozen) return;',
		replace: 'if (!this.goal) return;',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'landmarks passed are forgotten',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: 'this.lastSafe = passed;',
		replace: '',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'being thrown back is not told to the journey',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: 'journey?.arrived(back.id);',
		replace: '',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'the eyes swing across the city when moved',
		file: 'src/lib/visit/city/metropolis/cityrig.ts',
		find: 'to[2] - from[2]) > MOVED;',
		replace: 'to[2] - from[2]) > 1000;',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'a stretch is noticed from a ride',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: 'this.walker.riding ||',
		replace: 'false ||',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'standing still is seen',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: 'return here && this.moving() && this.sweep.seen ? this.challenge() : undefined;',
		replace: 'return here && this.sweep.seen ? this.challenge() : undefined;',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'walking straight in is let by',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: "while (this.sweep.sight === 'clear') this.sweep.sights.send({ type: 'tick', dt: 0.1 });",
		replace: '',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'every stretch is always watched',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: 'const isWatched = watched(since, this.random);',
		replace: 'const isWatched = true;',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'the first crossing of the causeway is watched',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: '(candidate.later && this.met.size === 0)',
		replace: 'false',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'the ambush answer window is the usual one',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: 'export const WINDOW = 2 / 3;',
		replace: 'export const WINDOW = 1;',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'a ghost is still hunted on the way',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: "if (this.ghost()) this.machine.send({ type: 'call-off' });\n\t\telse",
		replace: 'if (false) {}\n\t\telse',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'a stretch is warned of in the safe spell',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: 'if (this.sheltered()) return;',
		replace: '',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'a drone throws you back like the eye',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: "if (this.current!.hunter === 'drone') {",
		replace: 'if (false) {',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'there is always somewhere to hide',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: "!eye && zone.cover ? ['hide', 'skip'] : ['skip']",
		replace: "!eye ? ['hide', 'skip'] : ['skip']",
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'the reeling never ends',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: 'if (this.reeling > 0) return;',
		replace: 'return;',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'ambushes ignore less motion',
		file: 'src/lib/visit/city/ambush/ambush.ts',
		find: 'timed: !this.reduced()',
		replace: 'timed: true',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'a challenge is dropped as soon as it is raised',
		file: 'src/lib/visit/city/ambush/direct.ts',
		find: "if (ambush.machine.is('challenged') && !challenging())",
		replace: "if (ambush.machine.is('challenged'))",
		tests: ['src/lib/app/game']
	},
	{
		name: 'the beam stays on while the eye looks away',
		file: 'src/lib/visit/city/ambush/beam.ts',
		find: "if (!at || sight === 'clear') return undefined;",
		replace: 'if (!at) return undefined;',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'a watched stretch has no posts',
		file: 'src/lib/visit/city/metropolis/exposure.ts',
		find: 'const height = end ? POST : 1;',
		replace: 'const height = 1;',
		tests: ['src/lib/visit/city/ambush']
	},
	{
		name: 'a diving drone never gets close',
		file: 'src/lib/kit/watcher/flight.ts',
		find: 'mix(DIVE.far, DIVE.near)',
		replace: 'DIVE.far',
		tests: ['src/lib/kit/watcher/drones']
	},
	{
		name: 'a reward is taken without its errand',
		file: 'src/lib/kit/rewards/inventory.ts',
		find: 'if (!wanted.ready) return',
		replace: 'if (false) return',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'a skipped reward can be skipped again',
		file: 'src/lib/kit/rewards/inventory.ts',
		find: 'this.errand(realm) ? this.hand(rewardFor(realm)!) : undefined',
		replace: 'rewardFor(realm) ? this.hand(rewardFor(realm)!) : undefined',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'reading is remembered into the next visit',
		file: 'src/lib/kit/rewards/inventory.ts',
		find: 'read.set(new Set());',
		replace: '',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'any file counts toward an errand',
		file: 'src/lib/kit/rewards/errands.ts',
		find: 'errand.files.filter((path) => read.has(path)).length',
		replace: 'read.size',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'one record is enough for the lens',
		file: 'src/lib/kit/rewards/errands.ts',
		find: "'highlights.log'),\n\t\t\t\t2,",
		replace: "'highlights.log'),\n\t\t\t\t1,",
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'any one skill makes the kit',
		file: 'src/lib/kit/rewards/errands.ts',
		find: 'matching.length || 1,',
		replace: '1,',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'the crew asks over the opening',
		file: 'src/lib/kit/rewards/serve.ts',
		find: 'if (errand && !busy())',
		replace: 'if (errand)',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'the fight is explained at every reward',
		file: 'src/lib/kit/rewards/dialogue.ts',
		find: '...(held === 1',
		replace: '...(held >= 1',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'reading from outside a place counts',
		file: 'src/lib/kit/shell/shell-nav.ts',
		find: 'if (here.length) host.read?.(here);',
		replace: 'host.read?.(paths);',
		tests: ['src/lib/kit/shell/shell-fs']
	},
	{
		name: 'a ward is explained every time',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'if (talk && !this.talked.has(ward)) {',
		replace: 'if (talk) {',
		tests: ['src/lib/visit/city/hub']
	},
	{
		name: 'nobody hears of rewards',
		file: 'src/lib/app/game.ts',
		find: 'serveRewards(commands, events, collection, () => story.active);',
		replace: 'serveRewards(commands, events, collection, () => true);',
		tests: ['src/lib/app/game']
	},
	{
		name: 'the view is not tipped for the page',
		file: 'src/lib/engine/cameras/head.ts',
		find: 'pitch: pitch - tipFor(fov)',
		replace: 'pitch',
		tests: ['src/lib/engine/cameras']
	},
	{
		name: 'a head turns the long way round',
		file: 'src/lib/engine/cameras/head.ts',
		find: 'Math.atan2(Math.sin(to - from), Math.cos(to - from))',
		replace: 'to - from',
		tests: ['src/lib/engine/cameras/head']
	},
	{
		name: 'a stride jumps to where it is going',
		file: 'src/lib/engine/cameras/head.ts',
		find: 'Math.min(distance * ease, speed * willing * dt) / distance',
		replace: '1',
		tests: ['src/lib/engine/cameras/head']
	},
	{
		name: 'the feet do not wait for the head',
		file: 'src/lib/engine/cameras/head.ts',
		find: 'const willing = 0.25 + 0.75 * Math.max(0, Math.cos(Math.min(Math.PI / 2, Math.abs(swing))));',
		replace: 'const willing = 1;',
		tests: ['src/lib/engine/cameras/head']
	},
	{
		name: 'the eyes lean toward the pointer',
		file: 'src/lib/engine/cameras/camera-rig.ts',
		find: 'if (this.firstPerson) return this.setHead(base, weighted);',
		replace: '',
		tests: ['src/lib/engine/cameras/camera-rig']
	},
	{
		name: 'half a name is sure already',
		file: 'src/lib/kit/shell/facing.ts',
		find: 'const sure = (typed: number, whole: number) => FIRST + (1 - FIRST) * Math.min(1, typed / whole);',
		replace:
			'const sure = (typed: number, whole: number) => 1 + typed * 0 + whole * 0 + FIRST * 0;',
		tests: ['src/lib/kit/shell/facing']
	},
	{
		name: 'the head snaps to what is typed',
		file: 'src/lib/app/world/head-look.ts',
		find: 'amount: before + (wanted.strength - before) * k',
		replace: 'amount: wanted.strength',
		tests: ['src/lib/app/world']
	},
	{
		name: 'looking about offers nothing',
		file: 'src/lib/app/world/hud.ts',
		find: "this.events.emit('world.regarded', { command });",
		replace: '',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the head stays turned when the feet set off',
		file: 'src/lib/app/world/head-look.ts',
		find: 'if (moved && !this.world.dragging()) this.world.faceAhead();',
		replace: '',
		tests: ['src/lib/app/world']
	},
	{
		name: 'a place is looked at from above',
		file: 'src/lib/visit/city/places/place-realm.ts',
		find: 'own.position[0] + (own.target[0] - own.position[0]) * inward,\n\t\t\tEYE,',
		replace:
			'own.position[0] + (own.target[0] - own.position[0]) * inward,\n\t\t\town.position[1],',
		tests: ['src/lib/visit/city/places']
	},
	{
		name: 'the banks of fog never move on a still view',
		file: 'src/lib/engine/scene/renderer.ts',
		find: 'this.scene.fog = { ...this.scene.fog, start: this.bankTime };',
		replace: 'this.scene.fog.start = this.bankTime;',
		tests: ['src/lib/engine/scene/renderer.test.ts']
	},
	{
		name: 'a realm keeps the last one’s banks of fog',
		file: 'src/lib/engine/scene/realm.ts',
		find: 'scene.fog.end = theme.banks ?? 0;',
		replace: 'scene.fog.end = theme.banks ?? scene.fog.end;',
		tests: ['src/lib/engine/scene/realm.test.ts']
	},
	{
		name: 'steps go on for ever',
		file: 'src/lib/visit/city/places/place-realm.ts',
		find: 'Math.max(-ROAM, Math.min(ROAM, v))',
		replace: 'v',
		tests: ['src/lib/visit/city/places']
	},
	{
		name: 'what is faced is not lit',
		file: 'src/lib/visit/city/places/place-realm.ts',
		find: 'const wanted = Math.max(standing, faced);',
		replace: 'const wanted = standing + faced * 0;',
		tests: ['src/lib/visit/city/places']
	},
	{
		name: 'nobody turns to the speaker',
		file: 'src/lib/visit/later/safehouse.ts',
		find: 'towards(rest, [member.at[0], member.at[1] + 6, member.at[2]], ATTEND)',
		replace: 'rest',
		tests: ['src/lib/visit/later/safehouse']
	},
	{
		name: 'standing, the neck cranes',
		file: 'src/lib/engine/cameras/head.ts',
		find: 'Math.max(CRANE.down, Math.min(CRANE.up, pitch))',
		replace: 'pitch',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'looking is measured to a thing’s name, not the thing',
		file: 'src/lib/visit/city/places/place-realm.ts',
		find: 'at: this.locate(m.path)!,',
		replace: 'at: m.at,',
		tests: ['src/lib/visit/city/places']
	},
	{
		name: 'a bare open follows a link that is not there',
		file: 'src/lib/kit/shell/shell-misc.ts',
		find: 'if (arg === undefined) return host.log!(true);',
		replace: 'if (arg === undefined) return;',
		tests: ['src/lib/kit/shell/shell-fs']
	},
	{
		name: 'close opens the log',
		file: 'src/lib/kit/shell/shell-misc.ts',
		find: 'run: () => host.log!(false)',
		replace: 'run: () => host.log!(true)',
		tests: ['src/lib/kit/shell/shell-fs']
	},
	{
		name: 'the opening forbids the log',
		file: 'src/lib/visit/story/story.ts',
		find: "|| (name === 'open' && !rest.length)",
		replace: '',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the light stands still on a structure',
		file: 'src/lib/engine/shaders/wgsl/chunks/swell-light.wgsl',
		find: 'bent * 18.8496 - time * 1.35 * pace + own * 6.2831',
		replace: 'bent * 18.8496 + own * 6.2831',
		tests: ['src/lib/engine/shaders']
	},
	{
		name: 'every structure swells together',
		file: 'src/lib/engine/shaders/wgsl/chunks/swell-light.wgsl',
		find: 'own * 6.2831);',
		replace: '0.0);',
		tests: ['src/lib/engine/shaders']
	},
	{
		name: 'a tendril carries no swell',
		file: 'src/lib/engine/shaders/wgsl/lattice.fragment.wgsl',
		find: 'swellLight(input.vAlong, input.vWorldPos, input.vSeed, time)',
		replace: '0.0',
		tests: ['src/lib/engine/shaders']
	},
	{
		name: 'the places swell as one thing',
		file: 'src/lib/engine/shaders/wgsl/place.fragment.wgsl',
		find: 'fract(input.vSeed * 0.6180339 + 0.13)',
		replace: '0.13',
		tests: ['src/lib/engine/shaders']
	},
	{
		name: 'taking leans away',
		file: 'src/lib/engine/cameras/gesture.ts',
		find: 'return { ...STILL, ahead: 0.4 * b, rise: -0.2 * b, pitch: -0.3 * b };',
		replace: 'return { ...STILL, ahead: -0.4 * b, rise: -0.2 * b, pitch: -0.3 * b };',
		tests: ['src/lib/engine/cameras/gesture']
	},
	{
		name: 'a crouch is never got up from',
		file: 'src/lib/engine/cameras/gesture.ts',
		find: "release: () => (name === 'crouch' ? 'rising' : undefined),",
		replace: 'release: () => undefined,',
		tests: ['src/lib/engine/cameras/gesture']
	},
	{
		name: 'less motion moves just as much',
		file: 'src/lib/engine/cameras/gesture.ts',
		find: 'if (!reduced) return motion;',
		replace: 'return motion;',
		tests: ['src/lib/engine/cameras/gesture']
	},
	{
		name: 'a jump starts from the tipped view',
		file: 'src/lib/engine/cameras/camera-rig.ts',
		find: 'head = (): Pose => (this.firstPerson && this.level) || this.pose();',
		replace: 'head = (): Pose => this.pose();',
		tests: ['src/lib/engine/cameras/camera-rig']
	},
	{
		name: 'a jump snaps to another lens',
		file: 'src/lib/engine/scene/transition.ts',
		find: 'fov = lens.from + (lens.warp - lens.from) * smoothstep(0.1, formed, elapsed);',
		replace: 'fov = BASE_FOV + (lens.warp - BASE_FOV) * smoothstep(0.1, formed, elapsed);',
		tests: ['src/lib/engine/scene/transition']
	},
	{
		name: 'what is typed moves nothing',
		file: 'src/lib/app/world/head-look.ts',
		find: 'return gestured(turned, this.gesturer.step(delta, this.world.reduced()), stature);',
		replace: 'return turned;',
		tests: ['src/lib/app/world']
	},
	{
		name: 'a glance outranks the prompt',
		file: 'src/lib/app/world/head-look.ts',
		find: 'this.facing ?? (this.glanced && { what: this.glanced.what, strength: GLANCE_STRENGTH });',
		replace:
			'(this.glanced && { what: this.glanced.what, strength: GLANCE_STRENGTH }) ?? this.facing;',
		tests: ['src/lib/app/world']
	},
	{
		name: 'nothing is told when a puzzle is solved',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'fixes.forEach((f) => f(landmark(c.to).names[0]));',
		replace: '',
		tests: ['src/lib/visit/city/hub']
	},
	{
		name: 'taking a reward is not told',
		file: 'src/lib/kit/rewards/serve.ts',
		find: "events.emit('rewards.taken', { id: reward.id });",
		replace: '',
		tests: ['src/lib/kit/rewards']
	},
	{
		name: 'hiding stays upright',
		file: 'src/lib/app/game-commands.ts',
		find: "commands.dispatch('world.gesture', { name: 'crouch' });",
		replace: '',
		tests: ['src/lib/app/game-commands']
	},
	{
		name: 'the intro is flown from above',
		file: 'src/lib/visit/city/metropolis/intro.ts',
		find: 'const EYES = GROUND + EYE_HEIGHT;',
		replace: 'const EYES = GROUND + EYE_HEIGHT + 20;',
		tests: ['src/lib/visit/city/metropolis/intro']
	},
	{
		name: 'being seen moves nothing',
		file: 'src/lib/app/world/cues.ts',
		find: ": what === 'seen' || what === 'scare'",
		replace: ": what === 'nothing'",
		tests: ['src/lib/app/world/cues']
	},
	{
		name: 'solving turns you nowhere',
		file: 'src/lib/app/world/cues.ts',
		find: 'if (toward) head.glance(toward);',
		replace: '',
		tests: ['src/lib/app/world/cues']
	},
	{
		name: 'nowhere new can be named while walking',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: 'const between = !this.standingAt && journey.length;',
		replace: 'const between = 0;',
		tests: ['src/lib/kit/waypoints', 'src/lib/visit/city/metropolis/avatar']
	},
	{
		name: 'stopping is a way round a shut way',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: 'journey?.gate(body.node ?? body.safe, goal.id);',
		replace: 'journey?.gate(body.node, goal.id);',
		tests: ['src/lib/visit/city/metropolis/metropolis']
	},
	{
		name: 'a shut way out can be taken',
		file: 'src/lib/kit/explore/place.ts',
		find: 'if (def.shut?.test.test(word))',
		replace: 'if (false)',
		tests: ['src/lib/kit/explore', 'src/lib/visit/street/folk/roam']
	},
	{
		name: 'the doors never open',
		file: 'src/lib/visit/story/story.ts',
		find: "if (r.way) this.steps.send({ type: 'next' });",
		replace: '',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'things are read from afar',
		file: 'src/lib/kit/explore/place.ts',
		find: 'if (thing.spot && thing.spot !== here)',
		replace: 'if (false)',
		tests: ['src/lib/kit/explore', 'src/lib/visit/street/folk/roam']
	},
	{
		name: 'the place never walks you',
		file: 'src/lib/kit/explore/explorer.ts',
		find: "if (response.walk) this.machine.send({ type: 'walk', to: response.walk });",
		replace: '',
		tests: ['src/lib/kit/explore', 'src/lib/visit/street/folk/roam']
	},
	{
		name: 'being found moves you back',
		file: 'src/lib/visit/story/story.ts',
		find: 'return beat.station;',
		replace: 'return undefined;',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the roam lines are not opened to be read',
		file: 'src/lib/visit/story/story.ts',
		find: "this.emit({ type: 'said', lines: r.lines, error: r.error, show: true });",
		replace: "this.emit({ type: 'said', lines: r.lines, error: r.error, show: false });",
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'skip does not get past the break-in',
		file: 'src/lib/visit/breakin/intrusion.ts',
		find: "return 'biometric';\n\t\t\t\t\t\t\t},",
		replace: 'return undefined;\n\t\t\t\t\t\t\t},',
		tests: ['src/lib/visit/breakin']
	},
	{
		name: 'any password gets in',
		file: 'src/lib/visit/breakin/intrusion.ts',
		find: "line === 'lantern-9'",
		replace: 'true',
		tests: ['src/lib/visit/breakin']
	},
	{
		name: 'the break-in goes on with a file unread',
		file: 'src/lib/visit/breakin/intrusion.ts',
		find: "return { out: DROP[name], on: name === 'creds.bak' };",
		replace: 'return { out: DROP[name], on: true };',
		tests: ['src/lib/visit/breakin']
	},
	{
		name: 'the buoy is left out of the lattice',
		file: 'src/lib/visit/later/approach.ts',
		find: '...buoyCells()',
		replace: '',
		tests: ['src/lib/visit/street/folk/roam']
	},
	{
		name: 'no horror after the safehouse',
		file: 'src/lib/app/sound.ts',
		find: "	hunted: 'horror'",
		replace: "	hunted: 'eerie'",
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the break-in is silent',
		file: 'src/lib/app/sound.ts',
		find: "	hacking: 'groove',",
		replace: "	hacking: 'eerie',",
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the groove never falters',
		file: 'src/lib/kit/audio/groove.ts',
		find: 'return turnEvents(step);',
		replace: 'return wonderEvents(step);',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the scan does not hold the music back',
		file: 'src/lib/kit/audio/groove.ts',
		find: 'return state.scanning ? scanEvents(step) : grooveEvents(step, state.alias);',
		replace: 'return grooveEvents(step, state.alias);',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the break-in loses its two-step',
		file: 'src/lib/kit/audio/groove.ts',
		find: 'kicks: [0, 10], snares: [4, 12], ghosts: [7, 15]',
		replace: 'kicks: [0, 8], snares: [4, 12], ghosts: [7, 15]',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the break-in is no longer drum and bass',
		file: 'src/lib/kit/audio/groove.ts',
		find: '	groove: 174,',
		replace: '	groove: 118,',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the hats forget the alias',
		file: 'src/lib/kit/audio/groove.ts',
		find: 'return state.scanning ? scanEvents(step) : grooveEvents(step, state.alias);',
		replace: 'return state.scanning ? scanEvents(step) : grooveEvents(step);',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the alias never reaches the music',
		file: 'src/lib/app/sound.ts',
		find: 'if (alias) sound.setAlias(alias);',
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the turn lands mid-bar',
		file: 'src/lib/kit/audio/engine.ts',
		find: 'if (left < RUN_UP) left += STEPS_PER_BAR;',
		replace: 'left = 0;',
		tests: ['src/lib/kit/audio/engine']
	},
	{
		name: 'no breath before something worse',
		file: 'src/lib/kit/audio/engine.ts',
		find: 'if (!breath && this.step >= this.droppedUntil)',
		replace: 'if (this.step >= this.droppedUntil)',
		tests: ['src/lib/kit/audio/engine']
	},
	{
		name: 'let in, and the music does not drop',
		file: 'src/lib/kit/audio/engine.ts',
		find: "if (!scanning && this.arrangement === 'groove') this.restart(DROP_STEP);",
		replace: '',
		tests: ['src/lib/kit/audio/engine']
	},
	{
		name: 'the groove loses its backbeat',
		file: 'src/lib/kit/audio/groove.ts',
		find: "if (at === 4 || at === 12) events.push({ kind: 'snare' }, { kind: 'clap' });",
		replace: "if (at === 4 || at === 12) events.push({ kind: 'clap' });",
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the eerie score plays under the break-in',
		file: 'src/lib/kit/audio/groove.ts',
		find: 'groove: { groove: 1, score: 0, ambience: 0, brightness: 1 },',
		replace: 'groove: { groove: 1, score: 0.25, ambience: 1, brightness: 1 },',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'bells and whispers play under the break-in',
		file: 'src/lib/kit/audio/groove.ts',
		find: '	groove: false,\n	warp: false,',
		replace: '	groove: true,\n	warp: false,',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the dive never thins away',
		file: 'src/lib/visit/breakin/dive.ts',
		find: 'white: smooth(3.15, FLASH, t) * (1 - smooth(FLASH + 0.15, DIVE.total, t)),',
		replace: 'white: smooth(3.15, FLASH, t),',
		tests: ['src/lib/visit/breakin/dive']
	},
	{
		name: 'the dive skips the waves',
		file: 'src/lib/visit/breakin/dive.ts',
		find: 'wave: band(1.1, 1.6, 2.2, 2.7, t),',
		replace: 'wave: 0,',
		tests: ['src/lib/visit/breakin/dive']
	},
	{
		name: 'the dive never reaches its light',
		file: 'src/lib/visit/breakin/dive.ts',
		find: 'light: smooth(2.7, FLASH, t),',
		replace: 'light: 0,',
		tests: ['src/lib/visit/breakin/dive']
	},
	{
		name: 'the causeway is never drawn',
		file: 'src/lib/visit/later/approach.ts',
		find: 'export const groundCells = (): Cell[] => shoreCells();',
		replace: 'export const groundCells = (): Cell[] => [];',
		tests: ['src/lib/visit/later/shore']
	},
	{
		name: 'the causeway has gaps',
		file: 'src/lib/visit/later/shore.ts',
		find: 'for (let s = 0; s <= end; s += CELL * 0.6) {',
		replace: 'for (let s = 0; s <= end; s += CELL * 3) {',
		tests: ['src/lib/visit/later/shore']
	},
	{
		name: 'walking outside has no pace',
		file: 'src/lib/engine/cameras/way.ts',
		find: 'Math.min(Math.abs(left), pace * dt)',
		replace: 'Math.abs(left)',
		tests: ['src/lib/engine/cameras/way', 'src/lib/app/world']
	},
	{
		name: 'walking outside is silent',
		file: 'src/lib/app/world/host.ts',
		find: "step: () => this.events.emit('city.step', {}),",
		replace: 'step: () => {},',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the walk home is as slow as it likes',
		file: 'src/lib/app/world/character-controller.ts',
		find: '(told.ok ? Math.max(1, told.seconds / HOMEWARD) : 1) *',
		replace: '(told.ok ? 1 : 1) *',
		tests: ['src/lib/app/world']
	},
	{
		name: 'the turn never spreads',
		file: 'src/lib/engine/effects/turn.ts',
		find: 'this.front += TURN.speed * dt;',
		replace: 'this.front += 0;',
		tests: ['src/lib/engine/effects/turn']
	},
	{
		name: 'the calm world is angry',
		file: 'src/lib/engine/effects/turn.ts',
		find: "if (mood === 'calm') this.front = 0;",
		replace: "if (mood === 'calm') this.front = ANGRY;",
		tests: ['src/lib/engine/effects/turn']
	},
	{
		name: 'turning restarts an angry world',
		file: 'src/lib/engine/effects/turn.ts',
		find: 'else if (this.front <= 0) this.front = 1;',
		replace: 'else this.front = 1;',
		tests: ['src/lib/engine/effects/turn']
	},
	{
		name: 'the rig types without a sound',
		file: 'src/lib/visit/breakin/typewriter.ts',
		find: "if (typed && head.text[head.shown - 1] !== ' ') struck.typed++;",
		replace: '',
		tests: ['src/lib/visit/breakin/typewriter']
	},
	{
		name: 'the rig prints all at once',
		file: 'src/lib/visit/breakin/typewriter.ts',
		find: 'if (time < each) {',
		replace: 'if (false) {',
		tests: ['src/lib/visit/breakin/typewriter']
	},
	{
		name: 'your own typing is typed again',
		file: 'src/lib/visit/breakin/typewriter.ts',
		find: 'if (head.instant || !head.text.length) {',
		replace: 'if (!head.text.length) {',
		tests: ['src/lib/visit/breakin/typewriter']
	},
	{
		name: 'the mood goes backwards',
		file: 'src/lib/app/atmosphere.ts',
		find: 'MOODS.indexOf(to) > MOODS.indexOf(from) ? to : undefined',
		replace: 'to',
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'back from the résumé to a calm world',
		file: 'src/lib/app/atmosphere.ts',
		find: "entered: () => 'hunted'",
		replace: "entered: () => 'calm'",
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'the dive is cut short by a silent opening',
		file: 'src/lib/app/atmosphere.ts',
		find: "if (!beat && (name === 'hacking' || name === 'diving')) return;",
		replace: '',
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'the world turns while you still roam',
		file: 'src/lib/app/atmosphere.ts',
		find: "roam: 'calm',",
		replace: "roam: 'turning',",
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'the music ignores the mood',
		file: 'src/lib/app/sound.ts',
		find: 'else sound.setScene(SCENE_OF[to]);',
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the dive is silent',
		file: 'src/lib/app/sound.ts',
		find: "if (to === 'diving') sound.play('dive');",
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the world ignores the mood',
		file: 'src/lib/app/world/runner.ts',
		find: "events.on('atmosphere.changed', ({ to }) => this.controller.setMood(WORLD_MOOD[to])),",
		replace: '',
		tests: ['src/lib/app/world/runner']
	},
	{
		name: 'the street is left open at its end',
		file: 'src/lib/visit/street/street.ts',
		find: '\tgate(blocks);',
		replace: '',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'no road in the street',
		file: 'src/lib/visit/street/street.ts',
		find: '\troad(blocks);',
		replace: '',
		tests: ['src/lib/visit/street/street', 'src/lib/visit/street/folk/roam']
	},
	{
		name: 'everything rises at once, ground and all',
		file: 'src/lib/engine/effects/build.ts',
		find: 'if (up < BUILD.ground) return dist / BUILD.spread;',
		replace: '',
		tests: ['src/lib/engine/effects/build']
	},
	{
		name: 'the build never finishes',
		file: 'src/lib/app/world/build-in.ts',
		find: 'realm?.build?.(done ? undefined : building.elapsed, building.focus);',
		replace: 'realm?.build?.(building.elapsed, building.focus);',
		tests: ['src/lib/app/world']
	},
	{
		name: 'a way out of the street is not looked at',
		file: 'src/lib/kit/explore/place.ts',
		find: 'regard: def.shut.aim,',
		replace: 'regard: undefined,',
		tests: ['src/lib/kit/explore', 'src/lib/visit/street/folk/roam']
	},
	{
		name: 'the train never comes',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'if (t < start + crossing) {',
		replace: 'if (t < start) {',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'the train always runs the same way',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'const way = n % 2 ? -1 : 1;',
		replace: 'const way = 1;',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'the steam hides what is behind it',
		file: 'src/lib/engine/effects/steam.ts',
		find: 'depthWrite: false,',
		replace: 'depthWrite: true,',
		tests: ['src/lib/engine/effects/steam']
	},
	{
		name: 'the world never hears where you stand',
		file: 'src/lib/app/publish.ts',
		find: "return events.emit('opening.stood', { place: fact.place, station: fact.station });",
		replace: 'return;',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the world ignores where the opening stands you',
		file: 'src/lib/app/world/runner.ts',
		find: "events.on('opening.stood', (stood) => this.stand(stood)),",
		replace: '',
		tests: ['src/lib/app/world/runner']
	},
	{
		name: 'one chapter reaches into another',
		file: 'src/lib/visit/arcade/room/place.ts',
		find: "import type { PlaceDef } from '#lib/kit/explore';",
		replace:
			"import type { PlaceDef } from '#lib/kit/explore';\nimport type { Spot as Elsewhere } from '#lib/visit/street';\nexport type Here = Elsewhere;",
		tests: ['src/lib/architecture']
	},
	{
		name: 'the kit reaches into the visit',
		file: 'src/lib/kit/explore/explorer.ts',
		find: "import { StateMachine, type Part, type StateDef } from '#lib/core/state-machine';",
		replace:
			"import { StateMachine, type Part, type StateDef } from '#lib/core/state-machine';\nexport { STREET as SOME_PLACE } from '#lib/visit/street';",
		tests: ['src/lib/architecture']
	},
	{
		name: 'a street stand is measured off the road',
		file: 'src/lib/visit/street/buildings/stands.ts',
		find: 'return { position: [x, y + EYES, z], target: FACES[spot] };',
		replace: 'return { position: [x, y + EYES + 3, z], target: FACES[spot] };',
		tests: ['src/lib/visit/street', 'src/lib/app/world']
	},
	{
		name: 'the feet walk the street on the water',
		file: 'src/lib/app/world/character-controller.ts',
		find: "return { ground: 'street', goal: stand === 'falling' ? 'mouth' : stand, eyes: STREET_EYES };",
		replace:
			"return { ground: 'shore', goal: stand === 'falling' ? 'mouth' : stand, eyes: STREET_EYES };",
		tests: ['src/lib/app/world']
	},
	{
		name: 'the signs light before the build reaches them',
		file: 'src/lib/visit/street/street-set.ts',
		find: ': builtAt(building.focus, sign.at)) +',
		replace: ': -1000) +',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the city grows into the street',
		file: 'src/lib/kit/atlas/index.ts',
		find: 'clearing: { along: 105, radius: 400 }',
		replace: 'clearing: { along: 105, radius: 250 }',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'a short answer opens the whole log',
		file: 'src/lib/kit/shell/log-view.ts',
		find: "if (lines > PEEK.lines && this.chosen !== 'closed') return 'open';",
		replace: "if (this.chosen !== 'closed') return 'open';",
		tests: ['src/lib/kit/shell/log-view']
	},
	{
		name: 'a log the visitor opened folds when they act',
		file: 'src/lib/kit/shell/log-view.ts',
		find: "acted: () => (this.chosen === 'open' ? undefined : 'folded'),",
		replace: "acted: () => 'folded',",
		tests: ['src/lib/kit/shell/log-view']
	},
	{
		name: 'a peek never goes',
		file: 'src/lib/kit/shell/log-view.ts',
		find: "expire: () => 'folded',",
		replace: 'expire: () => undefined,',
		tests: ['src/lib/kit/shell/log-view']
	},
	{
		name: 'the claw never slips',
		file: 'src/lib/visit/arcade/acts.ts',
		find: 'if (grabs === 1)',
		replace: 'if (false)',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'a winning grab costs nothing',
		file: 'src/lib/visit/arcade/acts.ts',
		find: 'state: { ...state, tokens: state.tokens - 1, grabs, chute, won: state.won + 1 },',
		replace: 'state: { ...state, grabs, chute, won: state.won + 1 },',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'taking the tokens leaves them in the tray',
		file: 'src/lib/visit/arcade/acts.ts',
		find: 'tokens: state.tokens + state.tray,\n\t\t\t\t\ttray: 0',
		replace: 'tokens: state.tokens + state.tray,\n\t\t\t\t\ttray: state.tray',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'what is hidden is listed',
		file: 'src/lib/kit/explore/place.ts',
		find: '.filter((t) => t.spot === spot && (all || !t.hidden))',
		replace: '.filter((t) => t.spot === spot)',
		tests: ['src/lib/kit/explore', 'src/lib/visit/arcade']
	},
	{
		name: 'a place forgets what was done in it',
		file: 'src/lib/kit/explore/explorer.ts',
		find: 'this.own = response.state;',
		replace: '',
		tests: ['src/lib/kit/explore', 'src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'a demo typed out by hand counts as the machine’s help',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'if (via) this.facts.helped = true;',
		replace: 'this.facts.helped = true;',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'QUORUM takes any vote',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'if (line.trim().toLowerCase() === QUORUM_PHRASE) {',
		replace: 'if (line.trim().length) {',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'a lesson done gives no ticket',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'this.room.adjust((s) => ({ ...s, tickets: s.tickets + 1, stubs: [...s.stubs, fact] }));',
		replace: '',
		tests: ['src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'a lesson done out of turn does not count',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'if (!this.cleared.has(lesson.id) && learned(lesson, progress))',
		replace:
			'if (!this.cleared.has(lesson.id) && this.lessons.is(lesson.id) && learned(lesson, progress))',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'the attendant repeats a lesson already done',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'puzzle.machine.running &&',
		replace: '',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'the jukebox takes a track it does not have',
		file: 'src/lib/app/atmosphere.ts',
		find: "if (e.type !== 'track' || e.n < 1 || e.n > TRACK_COUNT) return;",
		replace: "if (e.type !== 'track' || e.n < 1) return;",
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'the jukebox remembers its track after you leave',
		file: 'src/lib/app/atmosphere.ts',
		find: "this.is('calm') && this.where.is('arcade') ? Number(this.jukebox.state.slice(6)) : undefined",
		replace: 'Number(this.jukebox.state.slice(6))',
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'every jukebox track is the first',
		file: 'src/lib/kit/audio/groove.ts',
		find: 'return trackEvents(step, track);',
		replace: 'return trackEvents(step, 1);',
		tests: ['src/lib/kit/audio']
	},
	{
		name: 'the song’s chords climb over its home',
		file: 'src/lib/kit/audio/theme.ts',
		find: 'on ? 45 : 57',
		replace: '57',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the horror sings in the minor',
		file: 'src/lib/kit/audio/groove.ts',
		find: "lead('box', 'locrian', step, 4, 81)",
		replace: "lead('box', 'minor', step, 4, 81)",
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the jukebox forgets the tune',
		file: 'src/lib/kit/audio/jukebox.ts',
		find: "const note = themeAt('minor', step);",
		replace: "const note = themeAt('minor', -1);",
		tests: ['src/lib/kit/audio/jukebox']
	},
	{
		name: 'the safehouse is as loud as the chase',
		file: 'src/lib/app/atmosphere.ts',
		find: "safe: 'sheltered',",
		replace: '',
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'the safehouse is never found',
		file: 'src/lib/app/atmosphere.ts',
		find: "valgrind: 'hunted',\n	flee1: 'hunted',",
		replace: '',
		tests: ['src/lib/app/atmosphere']
	},
	{
		name: 'the room heard from the wrong side',
		file: 'src/lib/kit/audio/room.ts',
		find: 'const side = distance ? (dx * fz - dz * fx) / (ahead * distance) : 0;',
		replace: 'const side = distance ? (dz * fx - dx * fz) / (ahead * distance) : 0;',
		tests: ['src/lib/visit/arcade/sounds']
	},
	{
		name: 'the dead cabinet plays its tune',
		file: 'src/lib/visit/arcade/sounds.ts',
		find: "const cabinets = CABINETS.filter((c) => !('dead' in c && c.dead)).map((c) => {",
		replace: 'const cabinets = CABINETS.map((c) => {',
		tests: ['src/lib/visit/arcade/sounds']
	},
	{
		name: 'the claw lifts something every time',
		file: 'src/lib/visit/arcade/sounds.ts',
		find: "return deed.detail ? [now('claw'), now('grab', 1.7)] : [now('claw')];",
		replace: "return [now('claw'), now('grab', 1.7)];",
		tests: ['src/lib/visit/arcade/sounds']
	},
	{
		name: 'the arcade heard from the street',
		file: 'src/lib/app/sound.ts',
		find: 'if (inside) sound.setRoom(arcadeRoom(station));',
		replace: 'sound.setRoom(arcadeRoom(station));',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'a cabinet plays its demo before anyone plays it',
		file: 'src/lib/visit/arcade/screens.ts',
		find: 'at === undefined ? -1 : Math.max(0, now - at);',
		replace: 'at === undefined ? 0 : Math.max(0, now - at);',
		tests: ['src/lib/visit/arcade/screens']
	},
	{
		name: 'a demo still running when you come back in',
		file: 'src/lib/visit/arcade/screens.ts',
		find: '\t\t\tthis.played.clear();\n',
		replace: '',
		tests: ['src/lib/visit/arcade/screens']
	},
	{
		name: 'a tell shown before its lesson',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'order.indexOf(lesson) >= order.indexOf(t.lesson) &&',
		replace: '',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'two tells in one lesson',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: "const quiet = lesson === 'done' || ![...this.glimpsed.values()].includes(lesson);",
		replace: 'const quiet = true;',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'a tell seen again and again',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: '(t) =>\n\t\t\t\t!this.glimpsed.has(t.id) &&',
		replace: '(t) =>',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'the second look repeats',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'if (hidden && times === 2) {',
		replace: 'if (hidden && times >= 2) {',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'tells and notes carry over to a new visit',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'this.glimpsed = new Map();',
		replace: '',
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'the strip forgets your name',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'this.alias = alias.toUpperCase();',
		replace: '',
		tests: ['src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'the Morse runs on into the hats',
		file: 'src/lib/kit/audio/jukebox.ts',
		find: 'morse && loopStep < morse.length + STEPS_PER_BAR',
		replace: 'morse && loopStep < morse.length',
		tests: ['src/lib/visit/arcade/hidden']
	},
	{
		name: 'the odd tempo lost',
		file: 'src/lib/kit/audio/jukebox.ts',
		find: 'return tempo ? (STEP * TEMPO) / tempo : STEP;',
		replace: 'return STEP;',
		tests: ['src/lib/kit/audio', 'src/lib/visit/arcade/hidden']
	},
	{
		name: 'the ghost line plays forwards',
		file: 'src/lib/kit/audio/jukebox.ts',
		find: 'ghost: [...EERIE_LINE].reverse()',
		replace: 'ghost: [...EERIE_LINE]',
		tests: ['src/lib/kit/audio', 'src/lib/visit/arcade/hidden']
	},
	{
		name: 'the initials no longer spell anything',
		file: 'src/lib/visit/arcade/hidden.ts',
		find: "export const SCORE_INITIALS = ['WEK', 'EEP', 'COP', 'IES'] as const;",
		replace: "export const SCORE_INITIALS = ['WEK', 'EEP', 'COP', 'YES'] as const;",
		tests: ['src/lib/visit/arcade/hidden']
	},
	{
		name: 'the eye shows on every screen',
		file: 'src/lib/visit/arcade/screens.ts',
		find: "id === 'packet-run' ? eyeFor(this.time, this.eyeAt) : -1",
		replace: 'eyeFor(this.time, this.eyeAt)',
		tests: ['src/lib/visit/arcade/screens']
	},
	{
		name: 'the demo’s frame drops no beat',
		file: 'src/lib/app/sound.ts',
		find: "if (tell === 'demo') sound.dropBeat();",
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the tells never reach the bus',
		file: 'src/lib/visit/story/story.ts',
		find: "if (t.type === 'noticed') this.emit({ type: 'noticed', hidden: t.hidden });",
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the opening never hears the alias',
		file: 'src/lib/app/game.ts',
		find: 'this.alias = event.alias;\n\t\t\t\t\tthis.story.call(event.alias);\n\t\t\t\t\treturn',
		replace: 'this.alias = event.alias;\n\t\t\t\t\treturn',
		tests: ['src/lib/app/game']
	},
	{
		name: 'the attendant asks again for a walk already made',
		file: 'src/lib/visit/arcade/cabinets/lessons.ts',
		find: "done: (p) => p.visited.includes('row') || p.helped,",
		replace: "done: (p) => p.spot === 'row' || p.helped,",
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'QUORUM’s clock runs out into a failure',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: '\t\tthis.endVote();\n\t\tthis.facts.joined = true;',
		replace: '\t\tthis.endVote();',
		tests: ['src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'QUORUM’s clock runs under reduced motion',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'left: this.clocked ? QUORUM_SECONDS : undefined',
		replace: 'left: QUORUM_SECONDS',
		tests: ['src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'the floor keeps time to itself',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'this.hush(dt);\n\t\t\treturn false;',
		replace: 'this.hush(dt);\n\t\t\treturn true;',
		tests: ['src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'the loop holds no breath',
		file: 'src/lib/kit/audio/jukebox.ts',
		find: 'return stepOf(n) + (tail && ends ? tail / SAMPLE_RATE : 0);',
		replace: 'return stepOf(n);',
		tests: ['src/lib/visit/arcade/hidden']
	},
	{
		name: 'skip in the tutorial goes straight to the city',
		file: 'src/lib/visit/story/story.ts',
		find: "\t\t\tthis.hurried = true;\n\t\t\tthis.handOver();\n\t\t\tthis.say(['you leave the tutorial there.']);\n\t\t\treturn 'stir';",
		replace: '\t\t\treturn this.skipping();',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the turn is not hurried after a skip',
		file: 'src/lib/visit/story/story.ts',
		find: 'beat.after * (this.hurried && beat.turn ? HURRIED : 1)',
		replace: 'beat.after',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a skipped visit hurries the next one',
		file: 'src/lib/visit/story/story.ts',
		find: '\t\tif (this.started) return;\n\t\tthis.hurried = false;',
		replace: '\t\tif (this.started) return;',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'leaving the arcade skips the street’s tell',
		file: 'src/lib/visit/story/story.ts',
		find: "if (beat.aside) this.emit({ type: 'said', lines: [...beat.aside], show: true });",
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the street forgets its marks by the turn',
		file: 'src/lib/visit/street/ways/marks.ts',
		find: 'return { ...seen, stirred: true };',
		replace: 'return seen;',
		tests: ['src/lib/visit/street/ways/marks']
	},
	{
		name: '見 keeps flickering once watched',
		file: 'src/lib/visit/street/ways/marks.ts',
		find: '\t\tlight.flicker = undefined;\n\t\tlight.wrong = true;',
		replace: '\t\tlight.wrong = true;',
		tests: ['src/lib/visit/street/ways/marks']
	},
	{
		name: 'a reddened sign flickers',
		file: 'src/lib/visit/street/ways/marks.ts',
		find: 'if (light.anger > 0) light.flicker = undefined;',
		replace: '',
		tests: ['src/lib/visit/street/ways/marks']
	},
	{
		name: 'every sign dims as it stirs',
		file: 'src/lib/visit/street/ways/marks.ts',
		find: 'if (marks.stirred && sign.id === NEAREST_TOWER) {',
		replace: 'if (marks.stirred) {',
		tests: ['src/lib/visit/street/ways/marks']
	},
	{
		name: 'the arcade’s signs never gutter',
		file: 'src/lib/visit/street/ways/marks.ts',
		find: 'if (marks.shut && sign.id in ARCADE_SIGNS) {',
		replace: 'if (false) {',
		tests: ['src/lib/visit/street/ways/marks']
	},
	{
		name: 'the world never hears the beat',
		file: 'src/lib/app/world/runner.ts',
		find: "events.on('story.beat', ({ beat }) => this.controller.beat(beat)),",
		replace: '',
		tests: ['src/lib/app/world/runner']
	},
	{
		name: 'skip tutorial only skips the vote',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: "if (name === 'skip' && args[0] !== 'tutorial') {",
		replace: "if (name === 'skip') {",
		tests: ['src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'tentacles grow out of buildings that sink',
		file: 'src/lib/visit/street/buildings/furniture.ts',
		find: "BUILDINGS.filter((b) => fateOf(b.seed) === 'tentacles').forEach((b) => {",
		replace: 'BUILDINGS.filter((_, i) => i % 2 === 0).forEach((b) => {',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the head does not jolt at the lash',
		file: 'src/lib/visit/story/story.ts',
		find: "if (beat.gesture) this.emit({ type: 'acted', gesture: beat.gesture });",
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the safehouse cannot come undone',
		file: 'src/lib/visit/later/safehouse.ts',
		find: '\tchaos = (amount: number, focus: Vec3Tuple, push = 0) => this.cells.setChaos(amount, focus, push);',
		replace: '',
		tests: ['src/lib/visit/later/safehouse']
	},
	{
		name: 'the train never brakes into the station',
		file: 'src/lib/visit/street/ways/train.ts',
		find: '(RIDE.pace * into - (RIDE.pace ** 2 * into ** 2) / (4 * RIDE.brake))',
		replace: '(RIDE.pace * into)',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the doors stay shut at the platform',
		file: 'src/lib/visit/street/ways/train.ts',
		find: "this.run === 'standing' || (this.run === 'wrecking' && this.clock > WRECKED) ? 1 : 0;",
		replace: "this.run === 'wrecking' && this.clock > WRECKED ? 1 : 0;",
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'skipping the ride leaves the train pulling out of nowhere',
		file: 'src/lib/visit/street/ways/train.ts',
		find: "\t\t} else if (this.run === 'standing') {",
		replace: "\t\t} else if (this.run === 'standing' || this.run === 'riding') {",
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the train never leaves',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'return at < -(LINE.behind + TRAIN_LENGTH) ? undefined : at;',
		replace: 'return at;',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the buildings fill the tunnel',
		file: 'src/lib/visit/street/street.ts',
		find: 'inBore(u, y, s) || inPassage(u, y, s) || ',
		replace: 'inPassage(u, y, s) || ',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the street’s signs show through the tunnel',
		file: 'src/lib/visit/street/street-set.ts',
		find: "(sign.on === 'train' ? aboard : away < SIGHTED)",
		replace: "(sign.on === 'train' ? aboard : true)",
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'skipping the ride runs the turn',
		file: 'src/lib/visit/story/story.ts',
		find: '\t\tif (beat.skips) return beat.skips;',
		replace: '',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'a command of two words is never heard',
		file: 'src/lib/visit/story/story.ts',
		find: "if (line.trim().toLowerCase().split(/\\s+/).join(' ') === beat.command) {",
		replace: 'if (name === beat.command && !rest.length) {',
		tests: ['src/lib/visit/story']
	},
	{
		name: 'the eyes are left behind as the train pulls in',
		file: 'src/lib/app/world/character-controller.ts',
		find: '\t\t\t\t\t\t\t\tthis.follow(ridingAt(this.riding), delta);',
		replace: '\t\t\t\t\t\t\t\tthis.follow(standOf(this.station), delta);',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'the train comes in silent',
		file: 'src/lib/app/sound.ts',
		find: 'train = sound.ride({ brake: RIDE_BRAKES, stop: RIDE_SECONDS });',
		replace: 'train = undefined;',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the build starts on the floor of the world, under the train',
		file: 'src/lib/app/world/build-in.ts',
		find: 'focus: [x, Math.max(0, y), z]',
		replace: 'focus: [x, 0, z]',
		tests: ['src/lib/app/world/build-in']
	},
	{
		name: 'the train’s open doors are left as flat squares',
		file: 'src/lib/engine/shaders/wgsl/town.vertex.wgsl',
		find: 'let tucked = step(0.01, sliding);',
		replace: 'let tucked = 1.0;',
		tests: ['src/lib/visit/street/doors.test.ts']
	},
	{
		name: 'the arcade doors shut on you in the doorway',
		file: 'src/lib/visit/street/ways/marks.ts',
		find: 'if (along > ARCADE.s - THRESHOLD) return false;',
		replace: '',
		tests: ['src/lib/visit/street/doors.test.ts']
	},
	{
		name: 'leaving the arcade jumps to the street',
		file: 'src/lib/app/world/character-controller.ts',
		find: "if (this.ground === 'arcade' && along.ground === 'street') {",
		replace: 'if (false) {',
		tests: ['src/lib/app/world/character-controller.test.ts']
	},
	{
		name: 'the arcade room is mirrored into its building',
		file: 'src/lib/visit/street/layout.ts',
		find: 'at: ([x, y, z]) => streetPoint(ARCADE_ROOM.s + z, -x, FLOOR + y),',
		replace: 'at: ([x, y, z]) => streetPoint(ARCADE_ROOM.s + z, x, FLOOR + y),',
		tests: ['src/lib/app/world/arcade-ground.test.ts']
	},
	{
		name: 'the scanner runs on past its line',
		file: 'src/lib/kit/audio/primitives.ts',
		find: 'export const SCAN_PASS = 1.6;',
		replace: 'export const SCAN_PASS = 2.4;',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'a full path into a place is not known',
		file: 'src/lib/kit/explore/place.ts',
		find: 'if (path.startsWith(`${def.root}/`)) return path.slice(def.root.length + 1);',
		replace: '',
		tests: ['src/lib/kit/explore/place', 'src/lib/visit/street/folk/roam']
	},
	{
		name: 'the street’s directory cannot be listed from above',
		file: 'src/lib/kit/explore/place.ts',
		find: 'if (below) return say([below]);',
		replace: '',
		tests: ['src/lib/kit/explore/place']
	},
	{
		name: 'a machine started part way begins at the start',
		file: 'src/lib/core/state-machine.ts',
		find: 'this.current = state;',
		replace: 'this.current = this.initial;',
		tests: ['src/lib/core/state-machine']
	},
	{
		name: 'a jump into the city leaves the ways behind it shut',
		file: 'src/lib/visit/city/hub/hub.ts',
		find: 'advance(CHAPTERS.indexOf(crossings(CHAPTERS[0].from, node).at(-1)!) + 1);',
		replace: '',
		tests: ['src/lib/app/admin']
	},
	{
		name: 'a jump leaves what was done before it',
		file: 'src/lib/app/game.ts',
		find: "this.fresh();\n\t\tthis.atmosphere.send({ type: 'hack' });",
		replace: "this.atmosphere.send({ type: 'hack' });",
		tests: ['src/lib/app/admin']
	},
	{
		name: 'a challenge outlives a restore',
		file: 'src/lib/kit/watcher/watcher.ts',
		find: "this.phases.send({ type: 'escape' });\n\t\tthis.grace",
		replace: 'this.grace',
		tests: ['src/lib/app/admin']
	},
	{
		name: 'the city stays quiet after the opening',
		file: 'src/lib/app/world/host.ts',
		find: ".includes(this.at ?? '');",
		replace: ".includes(this.at ?? 'ride');",
		tests: ['src/lib/app/world/host']
	},
	{
		name: 'the eye is there at once when it is let be seen',
		file: 'src/lib/kit/watcher/eye.ts',
		find: 'this.formed = 0;',
		replace: 'this.formed = 1;',
		tests: ['src/lib/kit/watcher/eye']
	},
	{
		name: 'the line runs dead straight',
		file: 'src/lib/visit/street/ways/line.ts',
		find: 'off: BEND.out * Math.sin(a) ** 2,',
		replace: 'off: 0,',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'your eyes leave the rails on the bend',
		file: 'src/lib/visit/street/buildings/stands.ts',
		find: 'const [bu, by, bs] = onLine([u, CARRIAGE[1], CARRIAGE[2] - LEAN * lean]);',
		replace: 'const [bu, by, bs] = [u, CARRIAGE[1], CARRIAGE[2] - LEAN * lean];',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'the town hides the city from the window',
		file: 'src/lib/visit/street/approach.ts',
		find: 'roof: FLOOR + 15,',
		replace: 'roof: FLOOR + 40,',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'the city is built round the train like anything else',
		file: 'src/lib/visit/street/ways/ride.ts',
		find: 'elapsed: Math.max(0, clock - RIDE_STAGE.from)',
		replace: 'elapsed: 1000',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'the air stays thin in the tunnel',
		file: 'src/lib/visit/street/ways/ride.ts',
		find: 'return CARRIAGE[0] + offset - STOP > LINE.tunnel ? RIDE_AIR : undefined;',
		replace: 'return RIDE_AIR;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'a staged build rises as fast as any',
		file: 'src/lib/engine/effects/build.ts',
		find: 'const climb = rise * (1 - Math.exp(-up / ease));',
		replace: 'const climb = BUILD.rise * (1 - Math.exp(-up / ease));',
		tests: ['src/lib/engine/effects/build']
	},
	{
		name: 'the head has turned before the warp lets you see',
		file: 'src/lib/visit/street/buildings/stands.ts',
		find: '{ at: 5, round: -80, up: -5, lean: 0 },',
		replace: '{ at: 3, round: -80, up: -5, lean: 0 },',
		tests: ['src/lib/app/world/arrival']
	},
	{
		name: 'your own bay is cut by pane edges',
		file: 'src/lib/visit/street/fx/glass.ts',
		find: 'const door = yourBay(u + FINE / 2, s) || (inDoor(u + FINE / 2) && s < RAIL.s);',
		replace: 'const door = inDoor(u + FINE / 2) && s < RAIL.s;',
		tests: ['src/lib/visit/street/life']
	},
	{
		name: 'the glass stays shut across the open door',
		file: 'src/lib/visit/street/fx/glass.ts',
		find: 'const wide = pane.wide * (pane.door ? 1 - open : 1) * grown;',
		replace: 'const wide = pane.wide * grown;',
		tests: ['src/lib/visit/street/life']
	},
	{
		name: 'the passengers are left behind by their train',
		file: 'src/lib/visit/street/folk/passengers.ts',
		find: 'posedFigure(p), aboard: true',
		replace: 'posedFigure(p)',
		tests: ['src/lib/visit/street/life']
	},
	{
		name: 'the seated passengers sink through their benches',
		file: 'src/lib/visit/street/folk/passengers.ts',
		find: 'const SEAT = 3;',
		replace: 'const SEAT = 1;',
		tests: ['src/lib/visit/street/life']
	},
	{
		name: 'the seated passengers’ feet go through the floor',
		file: 'src/lib/engine/voxels/person.ts',
		find: "const shin = pose === 'sit' ? Math.round(seatOf(person) / (C * look.height)) : undefined;",
		replace: 'const shin = undefined;',
		tests: ['src/lib/engine/voxels/person']
	},
	{
		name: 'the passengers’ bent legs shear round the bend',
		file: 'src/lib/engine/shaders/wgsl/town.vertex.wgsl',
		find: 'turnedBy(axes[1], heading), ',
		replace: 'axes[1], ',
		tests: ['src/lib/visit/street/life']
	},
	{
		name: 'the cars stand still',
		file: 'src/lib/engine/voxels/movers.ts',
		find: 'const d = (((from + speed * time) % total) + total) % total;',
		replace: 'const d = from % total;',
		tests: ['src/lib/visit/street/life']
	},
	{
		name: 'the boats sail through the town',
		file: 'src/lib/visit/city/metropolis/traffic.ts',
		find: '[water(-250, 170), water(-250, 1500)],',
		replace: '[water(0, 170), water(0, 1500)],',
		tests: ['src/lib/visit/city/metropolis/traffic']
	},
	{
		name: 'the boats sit dead on the water',
		file: 'src/lib/engine/voxels/movers.ts',
		find: 'z + fz * ahead + fx * right, 1], o + 12);',
		replace: 'z + fz * ahead + fx * right, 1], o + 12 + 0 * ride);\n\t\t\tout[o + 13] -= ride;',
		tests: ['src/lib/visit/city/metropolis/traffic']
	},
	{
		name: 'the town stops after its first rows, bare fields past them',
		file: 'src/lib/visit/street/approach.ts',
		find: 'rows: [13, 38, 63, 82, 101, 122, 143, 166, 190]',
		replace: 'rows: [13, 38]',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'the town’s holograms stand in the way of the city',
		file: 'src/lib/visit/street/signage/holograms.ts',
		find: 'high: 12,',
		replace: 'high: 40,',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'the train’s noise dies away before it arrives',
		file: 'src/lib/kit/audio/train.ts',
		find: 'release: 0.3,',
		replace: '',
		tests: ['src/lib/kit/audio/train']
	},
	{
		name: 'the screech starts before the brakes',
		file: 'src/lib/kit/audio/train.ts',
		find: "type: 'triangle',\n\t\t\tat: brake,",
		replace: "type: 'triangle',\n\t\t\tat: brake - 5,",
		tests: ['src/lib/kit/audio/train']
	},
	{
		name: 'the conductor says the same thing over and over',
		file: 'src/lib/visit/story/story.ts',
		find: 'this.announced++;',
		replace: '',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the tall ones do not grow toward the city',
		file: 'src/lib/visit/street/approach.ts',
		find: 'nearness(u) ** 1.5 * 90',
		replace: '0',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'one sign is drawn over another',
		file: 'src/lib/engine/effects/neon.ts',
		find: 'x += wide + GUTTER;',
		replace: 'x += wide / 2;',
		tests: ['src/lib/engine/effects/neon']
	},
	{
		name: 'register zero holds something',
		file: 'src/lib/visit/street/landmarks.ts',
		find: 'n === 0 ? 0 : (n * 73 + 43) % 256',
		replace: '(n * 73 + 43) % 256',
		tests: ['src/lib/visit/street/landmarks']
	},
	{
		name: 'the quay spells backwards',
		file: 'src/lib/visit/street/landmarks.ts',
		find: '>> (7 - bit)) & 1) === 1',
		replace: '>> bit) & 1) === 1',
		tests: ['src/lib/visit/street/landmarks']
	},
	{
		name: 'the pipeline lights all at once',
		file: 'src/lib/visit/street/landmarks.ts',
		find: 'stage / 5, FLOOR + 9',
		replace: '0, FLOOR + 9',
		tests: ['src/lib/visit/street/landmarks']
	},
	{
		name: 'the street’s dressing hangs in the way you walk',
		file: 'src/lib/visit/street/clearance.ts',
		find: 'if (y > feet + ROOM.under && y < feet + EYES + ROOM.over) return true;',
		replace: 'if (y > feet + EYES + ROOM.over) return true;',
		tests: ['src/lib/visit/street/clearance']
	},
	{
		name: 'the ticket gates run the length of the platform',
		file: 'src/lib/visit/street/station.ts',
		find: '	long: 0.75,',
		replace: '	long: 2.25,',
		tests: ['src/lib/visit/street/clearance']
	},
	{
		name: 'the wreck on the causeway lies across the way',
		file: 'src/lib/visit/later/approach.ts',
		find: 'return cells.out.filter((c) => !inShoreWay(c.at));',
		replace: 'return cells.out;',
		tests: ['src/lib/visit/later/clearance']
	},
	{
		name: 'the falling car leaves your feet in the air',
		file: 'src/lib/visit/street/buildings/stands.ts',
		find: 'const turn = (tilt - WRECK.angle) * k;',
		replace: 'const turn = 0 * k;',
		tests: ['src/lib/visit/street/buildings/stands']
	},
	{
		name: 'the ways are not aimed at',
		file: 'src/lib/visit/story/story.ts',
		find: 'what: `${STREET.id}:way:${fits[0]}`,',
		replace: 'what: `${STREET.id}:${fits[0]}`,',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the run up the falling car is on the wall’s clock',
		file: 'src/lib/visit/story/chase.ts',
		find: 'this.running -= dt * this.host.rate();',
		replace: 'this.running -= dt;',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the world never slows while you choose',
		file: 'src/lib/visit/story/chase.ts',
		find: '\t\tthis.host.pace(PACE.choosing);\n',
		replace: '',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'a crosshair off the view is lost',
		file: 'src/lib/app/world/hud.ts',
		find: 'const off = depth <= 0 || Math.abs(x) > 0.94 || Math.abs(y) > 0.9;',
		replace: 'const off = false;',
		tests: ['src/lib/app/world/hud']
	},
	{
		name: 'the drones fly through the city',
		file: 'src/lib/kit/watcher/flight.ts',
		find: 'return at[1] >= low ? at : [at[0], low, at[2]];',
		replace: 'return at;',
		tests: ['src/lib/kit/watcher/drones']
	},
	{
		name: 'the arches outlast the train coming down on them',
		file: 'src/lib/visit/street/alive.ts',
		find: '	speed: 120,',
		replace: '	speed: 30,',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the sea ends at its apron',
		file: 'src/lib/visit/city/metropolis/weather/ocean.ts',
		find: 'export const SKIRT = { scale: 10, reach: 4 } as const;',
		replace: 'export const SKIRT = { scale: 10, reach: 1 } as const;',
		tests: ['src/lib/visit/city/metropolis/weather/ocean']
	},
	{
		name: 'the town is built through the towers',
		file: 'src/lib/visit/street/approach.ts',
		find: '!towered(u, u + wide, near, near + 18)',
		replace: 'true',
		tests: ['src/lib/visit/street/entrance']
	},
	{
		name: 'lightning never strikes',
		file: 'src/lib/engine/effects/lightning.ts',
		find: 'if (random() >= LIGHTNING.odds) return NONE;',
		replace: 'return NONE;',
		tests: ['src/lib/engine/effects/lightning']
	},
	{
		name: 'a swaying cube gets new numbers every frame',
		file: 'src/lib/engine/shaders/wgsl/town.vertex.wgsl',
		find: 'aliveOf(m[3].xyz, seed,',
		replace: 'aliveOf(m[3].xyz + vec3<f32>(time), seed,',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'what is higher falls first, through what is under it',
		file: 'src/lib/visit/street/alive.ts',
		find: 'Math.max(0, y - FLOOR) * FALL.rise;',
		replace: '-Math.max(0, y - FLOOR) * FALL.rise;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'a building the chase runs behind comes down',
		file: 'src/lib/visit/street/alive.ts',
		find: '(u > 0 || s >= COLLAPSE.left)',
		replace: 'true',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'a hole opens under a way that is run',
		file: 'src/lib/visit/street/holes.ts',
		find: '{ s: 96, u: -6 },',
		replace: '{ s: 93, u: -6 },',
		tests: ['src/lib/visit/street/holes']
	},
	{
		name: 'the black hole never opens',
		file: 'src/lib/visit/street/void.ts',
		find: 'Math.min(1, Math.max(0, t / VOID.opens))',
		replace: '0',
		tests: ['src/lib/visit/street/holes']
	},
	{
		name: 'the whole pack is there from the start',
		file: 'src/lib/visit/street/processes.ts',
		find: 'const late = isChaser(i) && i >= HUSKS.opening;',
		replace: 'const late = false;',
		tests: ['src/lib/visit/street/processes']
	},
	{
		name: 'a respawned process keeps its old PID',
		file: 'src/lib/visit/street/processes.ts',
		find: 'slot.pid = this.next++;\n\t\t\t\tslot.left',
		replace: 'slot.left',
		tests: ['src/lib/visit/street/processes']
	},
	{
		name: 'sudo pkill never needs to re-authenticate',
		file: 'src/lib/visit/street/processes.ts',
		find: 'this.recharge = HUSKS.cooldown;',
		replace: 'this.recharge = 0;',
		tests: ['src/lib/visit/street/processes', 'src/lib/visit/story']
	},
	{
		name: 'killing one of the pack buys no time',
		file: 'src/lib/visit/story/chase.ts',
		find: 'const bought = slots.filter(isChaser).length * BOUGHT;',
		replace: 'const bought = 0;',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'you are caught with nobody behind you',
		file: 'src/lib/visit/story/chase.ts',
		find: 'if (!this.struck && !this.host.husks.chasing())',
		replace: 'if (false)',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the processes outlive the street',
		file: 'src/lib/visit/story/story.ts',
		find: '} else this.husks.stop();',
		replace: '}',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'a tag hides under the prompt',
		file: 'src/lib/app/world/hud.ts',
		find: 'const TAG_BAND = [16, 80] as const;',
		replace: 'const TAG_BAND = [0, 100] as const;',
		tests: ['src/lib/app/world/hud']
	},
	{
		name: 'every line is run as root',
		file: 'src/lib/kit/shell/sudo.ts',
		find: "if (words[0]?.toLowerCase() !== 'sudo')",
		replace: 'if (false)',
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'kill needs no sudo in the city',
		file: 'src/lib/kit/shell/shell-proc.ts',
		find: '\t\t\t\tif (!ctx.asRoot) {\n\t\t\t\t\tconst { error, hint } = denied',
		replace: '\t\t\t\tif (false) {\n\t\t\t\t\tconst { error, hint } = denied',
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'a kill in the chase needs no sudo',
		file: 'src/lib/visit/story/story.ts',
		find: 'if (asked.root) return this.chase.killing(beat, asked.name, asked.args);',
		replace: 'return this.chase.killing(beat, asked.name, asked.args);',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the counter forgets to grant sudo',
		file: 'src/lib/visit/arcade/acts.ts',
		find: "carried: [...state.carried.filter((c) => c !== 'glove'), 'glove', GRANTED]",
		replace: "carried: [...state.carried.filter((c) => c !== 'glove'), 'glove']",
		tests: ['src/lib/visit/arcade', 'src/lib/visit/story']
	},
	{
		name: 'VESPER never hands the grant over',
		file: 'src/lib/visit/story/story.ts',
		find: 'if (!granted) this.arcade.grant();',
		replace: '',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'a ticket prints no fact of the owner’s',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'const fact = TICKET_FACTS[id];',
		replace: "const fact = '';",
		tests: ['src/lib/visit/arcade']
	},
	{
		name: 'a bowl of noodles teaches nothing',
		file: 'src/lib/visit/story/story.ts',
		find: 'if (taught) this.learned.add(taught);',
		replace: '',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'a skip past the street hands over nothing',
		file: 'src/lib/visit/story/story.ts',
		find: 'for (const name of LEARNED) this.learned.add(name);',
		replace: '',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the espresso card makes up its own numbers',
		file: 'src/lib/visit/street/buildings/stall-menus.ts',
		find: '`ristretto · ${LATENCY.value} quicker pull',
		replace: '`ristretto · 70% quicker pull',
		tests: ['src/lib/visit/street/buildings/stall-menus']
	},
	{
		name: 'top runs before the espresso',
		file: 'src/lib/kit/shell/shell-proc.ts',
		find: "if (unknown('top')) return;",
		replace: '',
		tests: ['src/lib/kit/shell']
	},
	{
		name: 'the falling car never slides back once its roof breaks',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'const along = 0.5 * SLIDE.pull * t * t;',
		replace: 'const along = 0;',
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'the feet stay where the car was as it slides away',
		file: 'src/lib/visit/street/buildings/stands.ts',
		find: '+ slid[0] * k,',
		replace: ',',
		tests: ['src/lib/visit/street/buildings/stands']
	},
	{
		name: 'the pit takes the ground from under the steel stair',
		file: 'src/lib/visit/street/alive.ts',
		find: '[GANTRY.foot[0] - 3.5, ROW.u0, GANTRY.foot[1] - 4.6, GANTRY.foot[1] + 4]',
		replace: '[0, 0, 0, 0]',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the roof of the falling car never gives way',
		file: 'src/lib/visit/street/ways/moves.ts',
		find: "over: 'the aisle, as the roof gives way', breaks: true",
		replace: "over: 'the aisle, as the roof gives way'",
		tests: ['src/lib/visit/street/ways/moves']
	},
	{
		name: 'a leap down onto the car looks past it into the pit',
		file: 'src/lib/visit/street/ways/moves.ts',
		find: "const down = move.kind === 'leap' && from[1] - land[1] > LEAP_DOWN;",
		replace: 'const down = false;',
		tests: ['src/lib/visit/street/ways/moves']
	},
	{
		name: 'a glance down never turns the head',
		file: 'src/lib/visit/street/ways/moves.ts',
		find: 'const weight = SIGHT_WEIGHT * bump(alongStretch(pointsOf(word), stretch, at));',
		replace: 'const weight = 0;',
		tests: ['src/lib/visit/street/ways/moves']
	},
	{
		name: 'a pounce runs on past its window and never has you',
		file: 'src/lib/visit/story/chase-fight.ts',
		find: "tick: ({ dt }) => ((this.since += dt) >= seconds.open ? 'struck' : undefined),",
		replace: 'tick: ({ dt }) => void (this.since += dt),',
		tests: ['src/lib/visit/story/chase-fight']
	},
	{
		name: 'a pounce comes at you under reduced motion',
		file: 'src/lib/visit/story/chase-fight.ts',
		find: "if (!this.world.clocked()) return 'evaded';",
		replace: '',
		tests: ['src/lib/visit/story/chase-fight', 'src/lib/visit/story/story']
	},
	{
		name: 'killing any of them puts down the one pouncing',
		file: 'src/lib/visit/story/chase-fight.ts',
		find: "this.spec.kind === 'swarm' ? !!many : slot === this.fighter?.slot;",
		replace: "this.spec.kind === 'swarm' ? !!many : true;",
		tests: ['src/lib/visit/story/chase-fight']
	},
	{
		name: 'a pouncer comes down on top of you',
		file: 'src/lib/visit/street/pack.ts',
		find: 'const reach = Math.max(0, far - short) / far;',
		replace: 'const reach = 1;',
		tests: ['src/lib/visit/street/pack']
	},
	{
		name: 'one sudo kill ends a swarm',
		file: 'src/lib/visit/story/chase-fight.ts',
		find: "this.spec.kind === 'swarm' ? !!many : slot === this.fighter?.slot;",
		replace: 'slot === this.fighter?.slot;',
		tests: ['src/lib/visit/story/chase-fight']
	},
	{
		name: 'strike hits nothing, even with one in reach',
		file: 'src/lib/visit/story/story.ts',
		find: "const fight = this.fights.find((f) => f.spec.kind === 'strike' && f.window && f.fighter);",
		replace: 'const fight = undefined as ChaseFight | undefined;',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'an ambush sends the same one twice',
		file: 'src/lib/visit/story/chase.ts',
		find: ".filter((h) => isChaser(h.slot) && h.state === 'running' && !taken.has(h.slot));",
		replace: ".filter((h) => isChaser(h.slot) && h.state === 'running');",
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'one struck is never thrown back',
		file: 'src/lib/visit/street/pack.ts',
		find: "if (this.lunges.get(slot)?.kind === 'rush')",
		replace: 'if (false)',
		tests: ['src/lib/visit/street/pack']
	},
	{
		name: 'the eyes turn a corner of a run only after it',
		file: 'src/lib/app/world/character-controller.ts',
		find: 'leadOf(word, feet.at, Math.max(0, this.stretch))',
		replace: 'undefined',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'the lens never kicks through the air',
		file: 'src/lib/app/world/rush.ts',
		find: '(rush.move && FLUNG.has(rush.move) ? RUSH_FOV.flung : 0)',
		replace: '0',
		tests: ['src/lib/app/world/rush']
	},
	{
		name: 'full signal shows a red edge',
		file: 'src/lib/app/world/danger.ts',
		find: 'if (lost <= 0) return { edge: 0, beat: DANGER.slow };',
		replace: '',
		tests: ['src/lib/app/world/danger']
	},
	{
		name: 'the music plays on in the air off the roof',
		file: 'src/lib/kit/audio/groove.ts',
		find: 'if (hush) return [];',
		replace: '',
		tests: ['src/lib/kit/audio/groove']
	},
	{
		name: 'the pack never presses harder',
		file: 'src/lib/visit/street/pack.ts',
		find: 'const now = pressed(this.pressure);',
		replace: 'const now = pressed(0);',
		tests: ['src/lib/visit/street/pack']
	},
	{
		name: 'the alley’s lamp burns steady',
		file: 'src/lib/visit/street/signage/lights.ts',
		find: "14, SICKLY, 'stutter'",
		replace: '14, SICKLY',
		tests: ['src/lib/visit/street/buildings/chase-alley']
	},
	{
		name: 'a moment of the chase never ends',
		file: 'src/lib/visit/street/fx/spectacle.ts',
		find: 'seconds < x.at + x.seconds',
		replace: 'true',
		tests: ['src/lib/visit/street/fx/spectacle']
	},
	{
		name: 'the last legs give as long to type as the first',
		file: 'src/lib/visit/street/pack.ts',
		find: 'export const quicknessOf = (pressure: number) => 1 - TIGHTER * Math.max(0, Math.min(1, pressure));',
		replace: 'export const quicknessOf = (pressure: number) => 1 + 0 * pressure;',
		tests: ['src/lib/visit/story/chase-fight']
	},
	{
		name: 'the picture tears no more however much signal is lost',
		file: 'src/lib/visit/street/alive.ts',
		find: 'tearing ? 1 + (TEAR.strained - 1) * Math.max(0, Math.min(1, lost)) : 0;',
		replace: 'tearing ? 1 : 0;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the heart never beats',
		file: 'src/lib/app/sound.ts',
		find: "if (edge > 0) play('heart');",
		replace: '',
		tests: ['src/lib/app/sound']
	},
	{
		name: 'the alley is as lit as the street',
		file: 'src/lib/visit/street/buildings/chase-alley.ts',
		find: '	dark: 0.22,',
		replace: '	dark: 1,',
		tests: ['src/lib/visit/street/buildings/chase-alley']
	},
	{
		name: 'the husk on the ledge never comes down',
		file: 'src/lib/visit/street/pack.ts',
		find: "if (lunge?.kind === 'perched') this.lunges.set(slot, { ...lunge, kind: 'dropped', t: 0 });",
		replace: '',
		tests: ['src/lib/visit/street/pack']
	},
	{
		name: 'the head leans out of a turn',
		file: 'src/lib/app/world/character-controller.ts',
		find: 'Math.min(LEAN.most, -turning * LEAN.k)',
		replace: 'Math.min(LEAN.most, turning * LEAN.k)',
		tests: ['src/lib/app/world/character-controller']
	},
	{
		name: 'every bare kill goes through',
		file: 'src/lib/visit/story/story.ts',
		find: 'if (!this.bareKilled) {',
		replace: 'if (true) {',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'one in your way is timed on the stopped world’s clock',
		file: 'src/lib/visit/story/chase-fight.ts',
		find: "this.spec.kind === 'block' ? wall : dt",
		replace: 'dt',
		tests: ['src/lib/visit/story/chase-fight']
	},
	{
		name: 'nothing stands in the way',
		file: 'src/lib/visit/story/chase.ts',
		find: 'this.running <= this.blocking) this.block(beat);',
		replace: 'this.running <= -1) this.block(beat);',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the world stays stopped once the way is clear',
		file: 'src/lib/visit/story/chase.ts',
		find: 'if (this.running !== undefined) this.host.pace(this.ran === WRECK_WAY',
		replace: 'if (false) this.host.pace(this.ran === WRECK_WAY',
		tests: ['src/lib/visit/story/story']
	},
	{
		name: 'the one in your way runs with the pack',
		file: 'src/lib/visit/street/pack.ts',
		find: "if (lunge?.from && lunge.kind === 'blocking')",
		replace: 'if (false)',
		tests: ['src/lib/visit/street/pack']
	},
	{
		name: 'the great mouth lets the shutter by',
		file: 'src/lib/visit/street/mouth.ts',
		find: 'smooth(GNASH.chomp - GNASH.closing, GNASH.chomp, since) *',
		replace: '0 *',
		tests: ['src/lib/visit/street/mouth']
	},
	{
		name: 'a mouth with its teeth pointing out',
		file: 'src/lib/visit/street/mouth.ts',
		find: 'const out = root - long * along * 0.85;',
		replace: 'const out = root + long * along * 0.85;',
		tests: ['src/lib/visit/street/mouth']
	},
	{
		name: 'every ring of a mouth bites together',
		file: 'src/lib/visit/street/mouth.ts',
		find: 'time * GNASH.rate - ring / RINGS.length;',
		replace: 'time * GNASH.rate;',
		tests: ['src/lib/visit/street/mouth']
	},
	{
		name: 'no mouth ever breaks out of the city',
		file: 'src/lib/visit/street/mouth.ts',
		find: 'if (seconds !== undefined && seconds >= 0) last = [i, seconds];',
		replace: 'if (false) last = [i, seconds!];',
		tests: ['src/lib/visit/street/mouth']
	},
	{
		name: 'a mouth breaks out where nobody looks',
		file: 'src/lib/visit/street/mouth.ts',
		find: 'if (t >= 0 && t < long) return',
		replace: 'if (false) return',
		tests: ['src/lib/visit/street/mouth']
	},
	{
		name: 'the mouths have no tentacles',
		file: 'src/lib/visit/street/mouth.ts',
		find: 'if (index === 0) return;',
		replace: 'return;',
		tests: ['src/lib/visit/street/mouth']
	},
	{
		name: 'Tab never moves past the first offer',
		file: 'src/lib/kit/shell/offers.ts',
		find: 'return fits[(fits.indexOf(line) + 1) % fits.length];',
		replace: 'return fits[0];',
		tests: ['src/lib/kit/shell/offers']
	},
	{
		name: 'nobody pointing down a way shows at the prompt',
		file: 'src/lib/visit/story/offers.ts',
		find: 'return pointing\n',
		replace: 'return false\n',
		tests: ['src/lib/visit/story/offers']
	},
	{
		name: 'the arcade lights the line before anyone needs it',
		file: 'src/lib/visit/arcade/room/floor.ts',
		find: 'return step && this.hinted === `${lesson.id}:${step.id}`',
		replace: 'return step',
		tests: ['src/lib/visit/arcade/room/floor']
	},
	{
		name: 'the car still rocks once it has stopped',
		file: 'src/lib/visit/street/ways/train.ts',
		find: 'side: speed * ROCK.side *',
		replace: 'side: ROCK.side *',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'a passing train is heard every frame it is near',
		file: 'src/lib/visit/street/ways/train.ts',
		find: '&& !(Math.abs(before ?? Infinity) < PASS_HEARD);',
		replace: ';',
		tests: ['src/lib/visit/street/folk/passengers']
	},
	{
		name: 'thunder rolls as long as the flash lasts',
		file: 'src/lib/engine/effects/lightning.ts',
		find: 'strikeAt(before).bright === 0 && ',
		replace: '',
		tests: ['src/lib/engine/effects/lightning']
	},
	{
		name: 'the passengers sit like statues while the car rocks',
		file: 'src/lib/visit/street/folk/passengers.ts',
		find: 'const by = lean * ',
		replace: 'const by = 0 * ',
		tests: ['src/lib/visit/street/folk/passengers']
	},
	{
		name: 'the town’s holograms are on before the town is there',
		file: 'src/lib/visit/street/signage/holograms.ts',
		find: 'if (front === undefined) return Infinity;',
		replace: 'return Infinity;',
		tests: ['src/lib/visit/street/approach']
	},
	{
		name: 'ads snap on with no ignition',
		file: 'src/lib/engine/effects/ignite.ts',
		find: 'if (still || since >= IGNITE.lasts) return ON;',
		replace: 'return ON;',
		tests: ['src/lib/engine/effects/ignite']
	},
	{
		name: 'the bridge’s deck lies where the ships hit it',
		file: 'src/lib/visit/city/metropolis/skyline/waterfront.ts',
		find: '\tdeck: 26,\n',
		replace: '\tdeck: 12,\n',
		tests: ['src/lib/visit/city/metropolis/skyline/waterfront']
	},
	{
		name: 'the bridge’s cables hang straight from head to head',
		file: 'src/lib/visit/city/metropolis/skyline/waterfront.ts',
		find: 'return low + (top - low) * k * k;',
		replace: 'return top;',
		tests: ['src/lib/visit/city/metropolis/skyline/waterfront']
	},
	{
		name: 'the bridge ends in mid-air',
		file: 'src/lib/visit/city/metropolis/skyline/waterfront.ts',
		find: 'return deck + (LANDINGS.ground - deck) * k;',
		replace: 'return deck;',
		tests: ['src/lib/visit/city/metropolis/skyline/waterfront']
	},
	{
		name: 'the bridge is built long before the train gets there',
		file: 'src/lib/visit/street/ways/ride.ts',
		find: '(BRIDGE_AT + AHEAD.lead - (CARRIAGE[0] + offset - STOP)) / RIDE.pace;',
		replace: '1e3;',
		tests: ['src/lib/app/world/arrival']
	},
	{
		name: 'the fog banks stay thick all the way in',
		file: 'src/lib/visit/street/street-set.ts',
		find: 'banks = () => (this.air() === undefined ? undefined : RIDE_BANKS);',
		replace: 'banks = () => undefined;',
		tests: ['src/lib/visit/street/street-set']
	},
	{
		name: 'every giant of the circuit skyline is the same part',
		file: 'src/lib/visit/city/metropolis/circuits.ts',
		find: 'kind: PARTS[(n + row * 2) % PARTS.length],',
		replace: 'kind: PARTS[0],',
		tests: ['src/lib/visit/city/metropolis/circuits']
	},
	{
		name: 'the pieces of a computer lie flat',
		file: 'src/lib/visit/street/landmarks.ts',
		find: 'export const TIP = 0.3;',
		replace: 'export const TIP = 0;',
		tests: ['src/lib/visit/street/landmarks']
	},
	{
		name: 'the view to a piece of a computer is cleared only straight across from it',
		file: 'src/lib/visit/street/landmarks.ts',
		find: 'u0 < u[1] + (d[0] - near)',
		replace: 'u0 < u[1]',
		tests: ['src/lib/visit/street/landmarks']
	},
	{
		name: 'the thing in the dark alley breathes without pause',
		file: 'src/lib/visit/street/buildings/side-alleys.ts',
		find: 'since >= LURK.again && ',
		replace: '',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'a long call is typed on below its box, unseen',
		file: 'src/lib/visit/story/transmission.ts',
		find: 'Math.max(scrolled, typedTo - view);',
		replace: 'scrolled;',
		tests: ['src/lib/visit/story/transmission']
	},
	{
		name: 'the screens never look at you',
		file: 'src/lib/visit/street/signage/ads.ts',
		find: 'watched === undefined ? 0 : still ? 1',
		replace: 'watched === undefined || watched >= 0 ? 0 : still ? 1',
		tests: ['src/lib/visit/street/street']
	},
	{
		name: 'nobody does anything with their hands',
		file: 'src/lib/visit/street/folk/folk.ts',
		find: 'const k = gesture.into * (1 - Math.min(1, going * 3));',
		replace: 'const k = 0;',
		tests: ['src/lib/visit/street/folk/crowd']
	},
	{
		name: 'the tower’s face closes its jaws as the lid opens, not as it shuts',
		file: 'src/lib/engine/shaders/wgsl/monolith.fragment.wgsl',
		find: 'let shut = 1.0 - clamp(max(stare, lid * 0.5), 0.0, 1.0);',
		replace: 'let shut = clamp(max(stare, lid * 0.5), 0.0, 1.0);',
		tests: ['src/lib/engine/shaders/library']
	},
	{
		name: 'a tendril’s hook curls up instead of down',
		file: 'src/lib/engine/voxels/lattice.ts',
		find: 'y -= CELL * HOOK_DROP * u * u;',
		replace: 'y += CELL * HOOK_DROP * u * u;',
		tests: ['src/lib/engine/voxels/lattice']
	},
	{
		name: 'the tentacles of a mouth droop to where people walk',
		file: 'src/lib/visit/street/mouth.ts',
		find: 'if (material === Material.Feeler && p[1] < PAVED + FEELER_FLOOR) return;',
		replace: '',
		tests: ['src/lib/visit/street/mouth', 'src/lib/visit/street/folk/crowd']
	},
	{
		name: 'a person’s cube is squashed along one axis',
		file: 'src/lib/engine/voxels/jointed-figures.ts',
		find: 'out.set([z[0] * d, z[1] * d, z[2] * d, material], o + 8);',
		replace: 'out.set([z[0] * h, z[1] * h, z[2] * h, material], o + 8);',
		tests: ['src/lib/visit/street/folk/turned']
	},
	{
		name: 'a tentacle’s cubes sink into one another',
		file: 'src/lib/visit/street/folk/turned.ts',
		find: 'reach += fat;',
		replace: 'reach += 1;',
		tests: ['src/lib/visit/street/folk/turned']
	},
	{
		name: 'a whiff of steam never ends',
		file: 'src/lib/visit/street/fx/whiff.ts',
		find: 'return this.since < WHIFF.life;',
		replace: 'return true;',
		tests: ['src/lib/visit/street/fx/whiff']
	},
	{
		name: 'a second bowl at the stall gives another whiff',
		file: 'src/lib/visit/street/buildings/stall-menus.ts',
		find: 'if (state.ate)\n\t\treturn { lines: [',
		replace: 'if (false)\n\t\treturn { lines: [',
		tests: ['src/lib/visit/street/buildings/stall-menus']
	},
	{
		name: 'a cache shows a hot key at the usual spread of reads',
		file: 'src/lib/sims/system/vitals.ts',
		find: 'export const HOT_FROM = 0.4;',
		replace: 'export const HOT_FROM = 0;',
		tests: ['src/lib/sims/system/vitals.test']
	},
	{
		name: 'the flash of a new leader never fades',
		file: 'src/lib/sims/system/vitals.ts',
		find: 'return Math.max(0, 1 - (this.city.now - at) / FLASH);',
		replace: 'return 1;',
		tests: ['src/lib/sims/system/vitals.test']
	},
	{
		name: 'a partition is never called stuck',
		file: 'src/lib/sims/system/vitals.ts',
		find: 'return { depth, stuck: depth >= STUCK };',
		replace: 'return { depth, stuck: false };',
		tests: ['src/lib/sims/system/vitals.test']
	},
	{
		name: 'the tower’s term ring ticks on every frame’s term, not only a new one',
		file: 'src/lib/sims/system/vitals.ts',
		find: 'if (term > this.termSeen && this.watching) this.termAt = now;',
		replace: 'if (this.watching) this.termAt = now;',
		tests: ['src/lib/sims/system/vitals.test']
	},
	{
		name: 'the city tells its ward at the waypoint it set off from, not only where it stands',
		file: 'src/lib/visit/city/metropolis/serve.ts',
		find: "if (at.kind !== 'departed')",
		replace: 'if (at.kind)',
		tests: ['src/lib/visit/city/metropolis/metropolis.test']
	},
	{
		name: 'a visitor put at a waypoint is in no ward that anyone is told of',
		file: 'src/lib/kit/waypoints/nav-agent.ts',
		find: "if (tell) this.announce('placed', id);",
		replace: '',
		tests: ['src/lib/visit/city/metropolis/metropolis.test']
	},
	{
		name: 'a stuck barge keeps going',
		file: 'src/lib/visit/city/metropolis/traffic.ts',
		find: 'const speed = stuck ? 0 : BARGE_SPEED',
		replace: 'const speed = BARGE_SPEED',
		tests: ['src/lib/visit/city/metropolis/traffic.test']
	},
	{
		name: 'the pack is made in view again',
		file: 'src/lib/visit/street/pack.ts',
		find: 'if (eyes && target && !lost && inView(eyes, target, placed.at)) return undefined;',
		replace: '',
		tests: ['src/lib/visit/street/pack']
	},
	{
		name: 'the head may turn at any speed again',
		file: 'src/lib/engine/cameras/chase.ts',
		find: 'return Math.max(-MAX_TURN, Math.min(MAX_TURN, next));',
		replace: 'return rate;',
		tests: ['src/lib/engine/cameras/chase']
	},
	{
		name: 'the roof gives way before the one that follows leaps on',
		file: 'src/lib/visit/street/ways/train.ts',
		find: "return down < 0 ? 'falling' : down < CAR.landing ? 'landing' : 'monster';",
		replace: "return down < 0 ? 'falling' : 'collapse';",
		tests: ['src/lib/visit/street/station']
	},
	{
		name: 'a shot out of reach still hits the one sliding',
		file: 'src/lib/visit/story/chase-fight.ts',
		find: "if (!this.inReach) return 'miss';",
		replace: '',
		tests: ['src/lib/visit/story/chase-fight']
	},
	{
		name: 'the overrun strobes',
		file: 'src/lib/visit/street/alive.ts',
		find: 'export const RIPPLE = { hz: 1, heart: 1.2 } as const;',
		replace: 'export const RIPPLE = { hz: 1, heart: 4 } as const;',
		tests: ['src/lib/visit/street/alive']
	},
	{
		name: 'the floor under you goes before you have run the alley',
		file: 'src/lib/visit/street/plunge.ts',
		find: '	last: 4.9,',
		replace: '	last: 1.0,',
		tests: ['src/lib/visit/street/fx/breach', 'src/lib/visit/street/plunge']
	},
	{
		name: 'the platform never gives you time to climb it',
		file: 'src/lib/visit/street/plunge.ts',
		find: 'export const PART = { air: 1.2, run: 1.4, hold: 3.4, jump: 1.0 } as const;',
		replace: 'export const PART = { air: 1.2, run: 0.1, hold: 3.4, jump: 1.0 } as const;',
		tests: ['src/lib/visit/street/plunge']
	},
	{
		name: 'the necropolis is there on the train, before the safehouse',
		file: 'src/lib/app/world/era.ts',
		find: "return at >= 0 && at < SAFEHOUSE_FROM ? 'metropolis' : 'necropolis';",
		replace: "return 'necropolis';",
		tests: ['src/lib/app/world/era']
	},
	{
		name: 'the shared ease lets a value run past its ends: smoothstep is not held to 0..1',
		file: 'src/lib/engine/shared/ease.ts',
		find: 'export const smoothstep = (a: number, b: number, x: number) => smooth((x - a) / (b - a));',
		replace:
			'export const smoothstep = (a: number, b: number, x: number) => (x - a) / (b - a);',
		tests: ['src/lib/engine/shared/ease.test']
	},
	{
		name: 'cd goes into the owner’s home before the opening is over',
		file: 'src/lib/kit/shell/shell-nav.ts',
		find: 'if (shut(destination(args[0])))\n\t\t\t\t\treturn fail(`bash: cd:',
		replace: 'if (false && shut(destination(args[0])))\n\t\t\t\t\treturn fail(`bash: cd:',
		tests: ['src/lib/kit/shell/commands.property.test']
	},
	{
		name: 'a move a machine refuses still changes its state',
		file: 'src/lib/core/state-machine.ts',
		find: 'throw new InvalidTransition(`${this.id}: invalid transition: ${from} -> ${to}`);',
		replace:
			'{ this.current = to; throw new InvalidTransition(`${this.id}: invalid transition: ${from} -> ${to}`); }',
		tests: ['src/lib/core/state-machine.property.test']
	},
	{
		name: 'the frame’s systems run last first',
		file: 'src/lib/core/tickable.ts',
		find: 'a.priority - b.priority || a.seq - b.seq',
		replace: 'b.priority - a.priority || a.seq - b.seq',
		tests: ['src/lib/core/tickable.test']
	},
	{
		name: 'a stalled frame is taken whole instead of as a short step',
		file: 'src/lib/core/game-loop.ts',
		find: 'Math.min(this.maxStep, Math.max(0, wall))',
		replace: 'Math.max(0, wall)',
		tests: ['src/lib/core/game-loop.test']
	},
	{
		name: 'a system that throws stops the rest of the frame',
		file: 'src/lib/core/tickable.ts',
		find: 'logger.error(`system "${entry.name}" failed`, error);',
		replace: 'throw error;',
		tests: ['src/lib/core/tickable.test']
	},
	{
		name: 'a child scope, when dropped, drops the services of its parent too',
		file: 'src/lib/core/scope.ts',
		find: '		this.parent?.children.delete(this);',
		replace: '		this.parent?.dispose();',
		tests: ['src/lib/core/scope.test']
	},
	{
		name: 'a scope lets go of what it made oldest first',
		file: 'src/lib/core/scope.ts',
		find: 'this.order.pop()!.dispose()',
		replace: 'this.order.shift()!.dispose()',
		tests: ['src/lib/core/scope.test']
	},
	{
		name: 'a registry takes a name twice and lets the second hide the first',
		file: 'src/lib/core/registry.ts',
		find: 'if (this.items.has(name)) throw new Error(`${this.what} "${name}" is already added`);',
		replace: '',
		tests: ['src/lib/core/registry.test']
	},
	{
		name: 'a tally eases away from its target, never reaching it',
		file: 'src/lib/core/tally.ts',
		find: 'return this.set(name, now + (target - now) * rate);',
		replace: 'return this.set(name, now - (target - now) * rate);',
		tests: ['src/lib/core/tally.test']
	}
];
