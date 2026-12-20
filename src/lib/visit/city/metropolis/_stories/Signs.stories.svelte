<script module lang="ts">
    import { Settings } from '#lib/core/runtime/settings';
    import { defineMeta } from '@storybook/sveltekit';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { LIVE, PARTITIONS } from '#lib/sims/system';
    import { storyCity, storyScope } from '#lib/_storybook/story-scope';
    import { CityRealm, isCauseway } from '#lib/visit/city/metropolis/metropolis';
    import { BUILDINGS, STREETS } from '#lib/visit/city/metropolis/nav/plan';
    import { podCentre, ringCells } from '#lib/visit/city/metropolis/build/pods';
    import { moverAt } from '#lib/engine/voxels/figures/movers';
    import { BargeFleet, bargeWays } from '#lib/visit/city/metropolis/life/city-traffic';

    /** Run the live city on, as if it had been playing, so there is something to see. */
    const live = storyScope.get(LIVE);
    const play = (seconds: number) => {
        for (let i = 0; i < seconds * 10; i++) live.step(0.1);
    };
    const near = (at: number[], by: [number, number, number]) => ({
        position: [at[0] + by[0], at[1] + by[1], at[2] + by[2]] as [number, number, number],
        target: at as [number, number, number]
    });

    const settings = new Settings({ matches: () => false });
    const { Story } = defineMeta({
        title: 'stage/City signs',
        component: StageView,
        args: {
            build: ({ scene, shaders, voxels }) => CityRealm.create({ scene, shaders, voxels, settings, ...storyCity }),
            gameRig: false,
            whole: true,
            href: '/hack?state=app:world:stages:explore'
        }
    });

    const rings = ringCells().find((c) => c.along === 0)!.at;
    const cache = podCentre(BUILDINGS.find((b) => b.service === 'cache')!);
    /** Where the first partition's barge stands (stuck, it does not move on). */
    const barge = moverAt(
        new BargeFleet({
            ways: bargeWays(STREETS.filter((s) => !isCauseway(s))),
            partitions: PARTITIONS
        }).movers[0],
        0
    ).at;
</script>

<!-- the tower's rings: a segment lit for each term and each lease epoch -->
<Story
    name="Tower rings"
    args={{
        build: ({ scene, shaders, voxels }) => {
            play(15);
            return CityRealm.create({ scene, shaders, voxels, settings, ...storyCity });
        },
        pose: near(rings, [-45, 18, -45])
    }}
/>

<!-- a new term: the leader is lost and the control plane elects another -->
<Story
    name="New term"
    args={{
        build: ({ scene, shaders, voxels }) => {
            play(15);
            live.fail('control');
            play(4);
            live.repair();
            play(3);
            return CityRealm.create({ scene, shaders, voxels, settings, ...storyCity });
        },
        pose: near(rings, [-45, 18, -45])
    }}
/>

<!-- one key takes nearly every read -->
<Story
    name="Hot key"
    args={{
        build: ({ scene, shaders, voxels }) => {
            live.skew(0.9);
            play(20);
            return CityRealm.create({ scene, shaders, voxels, settings, ...storyCity });
        },
        pose: near(cache, [-60, 10, -30])
    }}
/>

<!-- the control plane loses its majority: no pump may move a record, and the barges stop -->
<Story
    name="Stuck barges"
    args={{
        build: ({ scene, shaders, voxels }) => {
            play(12);
            live.fail('control');
            play(40);
            return CityRealm.create({ scene, shaders, voxels, settings, ...storyCity });
        },
        pose: near(barge, [0, 150, -1])
    }}
/>
