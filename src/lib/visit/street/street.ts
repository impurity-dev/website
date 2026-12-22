/**
 * The street you land in, as cubes: a narrow street on the edge of the grid, west of the harbour,
 * closed at both ends (a shuttered building, the arcade), a proper voxel city (the owner,
 * 2026-12-04). Put together here from its parts: `layout` (its measures and grid), `buildings`,
 * `furniture` (road, pavements, rail, stall, vending, wires and lanterns, tentacles), `train`
 * and `signs`. Its cubes are laid on the street's own grid (`STREET_FRAME` turns them into the
 * world), each of a material (`engine/voxels/town.ts`). The turn reaches it like everything
 * else: calm it is cool and still; angry it is red, it sways, its lanterns go out one by one and
 * tentacles grow out of its walls. Pure.
 */
import { Blocks, type Block } from '#lib/engine/voxels/town';
import { FLOOR } from './layout';
import { train } from '#lib/visit/street/ways/train';
import { BUILDINGS, building, behind, arcade, gate } from '#lib/visit/street/buildings/buildings';
import { road, pavements, vending, stall, overhead, tentacles, brackets } from '#lib/visit/street/buildings/furniture';
import { cafe, inCafe } from '#lib/visit/street/buildings/cafe';
import { alleys, inAlley, reaching, shadow } from '#lib/visit/street/buildings/side-alleys';
import { billboards } from '#lib/visit/street/signage/ads';
import { inBore, railway } from '#lib/visit/street/rail/station';
import { lash } from '#lib/visit/street/fx/lash';
import { hurled, riftRing } from '#lib/visit/street/fx/fall';
import { inPassage, quarter } from '#lib/visit/street/town/quarter';
import { roofs } from '#lib/visit/street/buildings/roofs';
import { alley } from '#lib/visit/street/buildings/chase-alley';
import { inWay } from '#lib/visit/street/town/clearance';
import { grasping } from '#lib/visit/street/plunge/holes';
import { duck } from '#lib/visit/street/plunge/duck';
import { mouthBlocks, MOUTHS } from '#lib/visit/street/plunge/mouth';
import { breach, inBreach } from '#lib/visit/street/fx/breach';

export * from './layout';
export * from '#lib/visit/street/ways/train';
export * from '#lib/visit/street/buildings/buildings';
export * from '#lib/visit/street/buildings/furniture';
export * from '#lib/visit/street/buildings/cafe';
export * from '#lib/visit/street/buildings/side-alleys';
export * from '#lib/visit/street/signage/street-signs';
export * from '#lib/visit/street/folk/people';
export * from '#lib/visit/street/rail/station';
export * from '#lib/visit/street/town/quarter';
export * from '#lib/visit/street/fx/breach';

/** The whole street as cubes on its own grid (see `STREET_FRAME`). */
export const streetBlocks = (): Block[] => {
    // the grid stands on the floor, so every row of cubes does too
    const blocks = new Blocks({ origin: [0, FLOOR, 0] });
    // the line runs through the buildings in tunnels: nothing of theirs in its bore
    // and the ways to the quarter behind the left-hand row through their ground floors
    // and nothing of their dressing in the room a walker needs, anywhere a way runs
    // and the espresso bar's room, in place of its building's shopfront, and the side alleys
    blocks.keepOut = (u, y, s) => inBore(u, y, s) || inPassage(u, y, s) || inCafe(u, y, s) || inAlley(u, y, s) || inWay(u, y, s);
    shadow(blocks);
    BUILDINGS.forEach((b) => building(blocks, b));
    blocks.keepOut = (u, y, s) => inBore(u, y, s) || inAlley(u, y, s);
    quarter(blocks);
    roofs(blocks);
    alley(blocks);
    blocks.keepOut = undefined;
    // the city's attack, hidden until it strikes, before the road and the lanterns take its slots
    lash(blocks);
    duck(blocks);
    hurled(blocks);
    riftRing(blocks);
    arcade(blocks);
    // the train first, so its lit windows keep their slots in its hollow body
    train(blocks);
    railway(blocks);
    pavements(blocks);
    vending(blocks);
    stall(blocks);
    cafe(blocks);
    alleys(blocks);
    blocks.keepOut = inWay;
    billboards(blocks);
    overhead(blocks);
    brackets(blocks);
    tentacles(blocks);
    reaching(blocks);
    // the alley behind the shutter is clear of the gate's body and the city beyond
    blocks.keepOut = inBreach;
    gate(blocks);
    blocks.keepOut = (u, y, s) => inBore(u, y, s) || inWay(u, y, s) || inBreach(u, y, s) || inAlley(u, y, s);
    behind(blocks);
    blocks.keepOut = undefined;
    breach(blocks);
    // last, so whatever stands in the road keeps its place
    road(blocks);
    // what comes up out of the holes passes through the road, on a grid of its own
    const below = new Blocks({ origin: [0, FLOOR, 0] });
    grasping(below);
    // the mouths break out through whatever stands there, each on a grid of its own
    const maws = MOUTHS.flatMap((_, i) => {
        const maw = new Blocks({ origin: [0, FLOOR, 0] });
        mouthBlocks(maw, i);
        return maw.out;
    });
    return [...blocks.out, ...below.out, ...maws];
};
