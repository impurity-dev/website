import { describe, expect, it } from 'vitest';
import { Blocks } from '#lib/engine/voxels/town';
import { arcadeBlocks, back, booth, cabinet, change, claw, counter, hall, pinball, rigs, scores, shell, STYLES, walls } from './interior';

const count = (build: (blocks: Blocks) => void) => {
    const blocks = new Blocks();
    build(blocks);
    return blocks.out.length;
};

/** How many cubes each piece of the room lays: a split of the room into files must not move one. */
const EXPECTED = {
    shell: 18098,
    hall: 20705,
    walls: 4831,
    rigs: 213,
    claw: 336,
    booth: 630,
    change: 136,
    counter: 407,
    scores: 352,
    back: 146,
    cabinet: 133,
    pinball: 127,
    total: 49417
};

describe('the arcade room, piece by piece', () => {
    it('lays the cubes it always did', () => {
        const got = {
            shell: count(shell),
            hall: count(hall),
            walls: count(walls),
            rigs: count(rigs),
            claw: count(claw),
            booth: count(booth),
            change: count(change),
            counter: count(counter),
            scores: count(scores),
            back: count(back),
            cabinet: count((b) => cabinet(b, [0, 20], 'front', 0.3, false, STYLES[0])),
            pinball: count((b) => pinball(b, [10, 30], 'left', 0.5, 0)),
            total: arcadeBlocks().length
        };
        expect(got).toEqual(EXPECTED);
    });
});
