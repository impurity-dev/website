import { owns } from './box';
import { describe, expect, it } from 'vitest';
import { rising } from '#lib/visit/city/metropolis/index';
import { Hub } from './hub';
import { WARD_TALK } from './chapters';
import { WALKABLE } from '#lib/visit/city/metropolis/nav/nav';
import { RESUME } from '#lib/content/resume';

const fresh = (ghost = false) => {
    const hub = new Hub({ watcher: { ghost } });
    hub.reset();
    hub.welcome();
    return hub;
};

describe('the causeway puzzle', () => {
    it('starts with the way under the water, and the crew saying what is wrong', () => {
        const spoken: string[][] = [];
        const hub = new Hub();
        hub.onSaid((l) => spoken.push(l));
        hub.reset();
        hub.welcome();
        expect(hub.path()).toEqual(['hub:chapter', 'chapter:investigating', 'puzzle:look']);
        expect(spoken.flat().join(' ')).toMatch(/causeway is not up/);
        expect(rising.causeway.revealed).toBe(0);
    });

    it('follows the world: reading the log is the first step, mounting the volume is the last', () => {
        const hub = fresh();
        expect(hub.puzzle!.step).toBe('look');
        expect(hub.exec('cat', ['/var/log/causeway.log']).lines.join(' ')).toMatch(/is the volume mounted/);
        expect(hub.puzzle!.step).toBe('mount');
        expect(hub.exec('mount', ['/dev/causeway', '/mnt/spare']).lines[0]).toMatch(/mounted on \/mnt\/spare/);
        // mounted, but in the wrong place: still not solved
        expect(hub.path().at(-1)).toBe('puzzle:mount');
        expect(hub.exec('umount', ['/mnt/spare']).lines[0]).toMatch(/unmounted/);
        const done = hub.exec('mount', ['/mnt/causeway']);
        expect(done.lines[0]).toMatch(/\/dev\/causeway mounted on \/mnt\/causeway/);
        expect(hub.chapter.state).toBe('solved');
        expect(done.said!.join(' ')).toMatch(/tiles are coming up/);
    });

    it('accepts either way of mounting, and says what is wrong with a wrong one', () => {
        const a = fresh();
        a.exec('mount', ['/dev/causeway', '/mnt/causeway']);
        expect(a.chapter.state).toBe('solved');
        const b = fresh();
        expect(b.exec('mount', ['/dev/nowhere', '/mnt/causeway']).error).toMatch(/special device does not exist/);
        expect(b.exec('mount', ['/dev/causeway', '/mnt/elsewhere']).error).toMatch(/mount point does not exist/);
        expect(b.exec('mount', ['/nowhere']).error).toMatch(/fstab/);
        expect(b.chapter.state).toBe('investigating');
        b.exec('mount', ['/dev/causeway', '/mnt/causeway']);
        expect(b.exec('mount', ['/dev/causeway', '/mnt/causeway']).error).toMatch(/already mounted/);
        expect(b.exec('ls', ['/mnt/causeway']).lines).toContain('tiles.idx');
    });

    it('shows an empty mount point before, the tiles after', () => {
        const hub = fresh();
        expect(hub.exec('ls', ['/mnt/causeway']).lines).toEqual(['(empty)']);
        expect(hub.exec('lsblk', []).lines.join('\n')).toMatch(/causeway\s+2G\s+ext4\s*$/m);
        hub.exec('mount', ['/mnt/causeway']);
        expect(hub.exec('lsblk', []).lines.join('\n')).toMatch(/\/mnt\/causeway/);
        expect(hub.exec('cat', ['/mnt/causeway/README']).lines[0]).toMatch(/mounted/);
    });

    it('climbs a ladder of hints that ends in the command', () => {
        const hub = fresh();
        hub.exec('lsblk', []);
        const rungs = [hub.hint()[0], hub.hint()[0], hub.hint()[0], hub.hint()[0]];
        expect(rungs[0]).toMatch(/lsblk/);
        expect(rungs[2]).toMatch(/mount \/dev\/causeway \/mnt\/causeway/);
        // it stays on the last rung
        expect(rungs[3]).toBe(rungs[2]);
    });

    it('refuses the way until it is solved, then lets the visitor go and the way rises', () => {
        const hub = fresh();
        expect(hub.gate('plaza:harbour', 'plaza:edge')).toMatch(/under the water/);
        expect(hub.gate('plaza:harbour', 'plaza:harbour')).toBeUndefined();
        hub.exec('mount', ['/mnt/causeway']);
        expect(hub.gate('plaza:harbour', 'plaza:edge')).toBeUndefined();
        hub.tick(1);
        expect(hub.chapter.state).toBe('emerging');
        expect(rising.causeway.revealed).toBeGreaterThan(20);
        hub.departed('plaza:harbour');
        expect(hub.chapter.state).toBe('crossing');
        expect(rising.causeway.whole).toBe(false);
        hub.arrived('plaza:edge');
        // arriving begins the next crossing: the lift
        expect(hub.path().at(-1)).toBe('puzzle:look');
        expect(hub.puzzle!.spec.id).toBe('lift');
    });

    it('can be skipped, and ghost solves it by itself', () => {
        const hub = fresh();
        expect(hub.skip().join(' ')).toMatch(/skipped/);
        expect(hub.chapter.state).toBe('solved');
        expect(hub.skip().join(' ')).toMatch(/nothing to skip/);
        const ghost = fresh(true);
        expect(ghost.gate('plaza:harbour', 'plaza:edge')).toBeUndefined();
        expect(ghost.chapter.state).toBe('solved');
    });

    it('begins again with a new visit', () => {
        const hub = fresh();
        hub.exec('mount', ['/mnt/causeway']);
        hub.reset();
        expect(hub.world.mounted('/dev/causeway')).toBe(false);
        expect(rising.causeway.revealed).toBe(0);
        expect(hub.chapter.state).toBe('here');
    });

    it('goes on to the lift: services and what they need', () => {
        const hub = fresh();
        hub.exec('mount', ['/mnt/causeway']);
        hub.departed('plaza:harbour');
        hub.arrived('plaza:edge');
        expect(hub.exec('systemctl', ['status', 'lift']).lines.join(' ')).toMatch(/waiting for power/);
        expect(hub.exec('journalctl', ['-u', 'lift']).lines.join(' ')).toMatch(/Requires=power/);
        // starting it without what it needs fails, and says why
        expect(hub.exec('systemctl', ['start', 'lift']).error).toMatch(/power.service is not running/);
        expect(hub.puzzle!.step).toBe('power');
        expect(hub.exec('systemctl', ['start', 'power']).lines[0]).toMatch(/started power/);
        expect(hub.puzzle!.step).toBe('lift');
        const done = hub.exec('systemctl', ['start', 'lift']);
        expect(done.said!.join(' ')).toMatch(/car is coming/);
        expect(hub.exec('systemctl', ['start', 'nothing']).error).toMatch(/could not be found/);
        expect(hub.exec('systemctl', ['frob', 'lift']).error).toMatch(/usage/);
        // stopping the power does not shut a lift that is open
        hub.exec('systemctl', ['stop', 'power']);
        expect(hub.chapter.state).toBe('solved');
    });

    it('goes on to the gateway: which port answers', () => {
        const hub = fresh();
        hub.skip();
        hub.arrived('plaza:edge');
        hub.skip();
        hub.arrived('plaza:service-row');
        expect(hub.puzzle!.spec.id).toBe('gateway');
        expect(hub.exec('curl', ['localhost:8080']).error).toMatch(/refused/);
        expect(hub.exec('ss', []).lines.join(' ')).toMatch(/9443\s+gateway/);
        expect(hub.exec('curl', ['http://localhost:9443/']).lines[0]).toMatch(/gangway is lowering/);
        expect(hub.chapter.state).toBe('solved');
        expect(hub.exec('curl', ['elsewhere:80']).error).toMatch(/resolve/);
    });

    it('shuts every way beyond the one in hand, and says how far you may go', () => {
        const hub = fresh();
        hub.exec('mount', ['/mnt/causeway']);
        // harbour to the Service Row crosses the lift too: only as far as Edge
        expect(hub.gate('plaza:harbour', 'plaza:service-row')).toMatch(/first, go as far as edge/);
        expect(hub.gate('plaza:edge', 'plaza:cache-market')).toMatch(/first, go as far as edge/);
        // doors and wards on the way are not shut by this
        expect(hub.gate('plaza:harbour', 'plaza:edge')).toBeUndefined();
    });

    it('ghost opens every way a route crosses at once', () => {
        const hub = fresh(true);
        expect(hub.gate('plaza:harbour', 'plaza:cache-market')).toBeUndefined();
        for (const way of ['causeway', 'lift', 'gateway'] as const) {
            hub.tick(1);
            expect(rising[way].revealed, way).toBeGreaterThan(0);
        }
    });

    /** Skip through the first chapters and arrive where the one wanted begins. */
    const at = (id: string) => {
        const hub = fresh();
        for (const [skip, to] of [
            ['causeway', 'plaza:edge'],
            ['lift', 'plaza:service-row'],
            ['gateway', 'plaza:cache-market'],
            ['ledger', 'plaza:ledger-quarter'],
            ['canal', 'plaza:canals'],
            ['yards', 'plaza:derived-yards']
        ]) {
            if (skip === id) return hub;
            hub.skip();
            hub.arrived(to);
        }
        return hub;
    };

    it('goes on to the ledger: a majority of three is two', () => {
        const hub = at('ledger');
        expect(hub.puzzle!.spec.id).toBe('ledger');
        expect(hub.exec('cat', ['/var/log/ledger.log']).lines.join(' ')).toMatch(/majority/);
        expect(hub.exec('systemctl', ['status', 'ledger@a']).lines.join(' ')).toMatch(/0 of 3/);
        hub.exec('systemctl', ['start', 'ledger@a']);
        expect(hub.chapter.state).toBe('investigating');
        hub.exec('systemctl', ['start', 'ledger@c']);
        expect(hub.chapter.state).toBe('solved');
        expect(hub.exec('journalctl', ['-u', 'ledger@b']).lines.join(' ')).toMatch(/2 of 3/);
    });

    it('goes on to the canal: ease the pressure first, then wait for it to drain', () => {
        const hub = at('canal');
        const status = () => hub.exec('systemctl', ['status', 'consumer']).lines.join(' ');
        expect(status()).toMatch(/stuck on message 4471/);
        // restarting the consumer alone does not catch up: the relay fills it faster
        hub.exec('systemctl', ['restart', 'consumer']);
        for (let t = 0; t < 30; t += 0.5) hub.tick(0.5);
        expect(hub.chapter.state).toBe('investigating');
        expect(hub.puzzle!.step).toBe('stop');
        expect(hub.world.backlog).toBeGreaterThan(5000);
        hub.exec('systemctl', ['stop', 'producer']);
        expect(hub.puzzle!.step).toBe('drain');
        for (let t = 0; t < 60 && hub.chapter.state === 'investigating'; t += 0.5) hub.tick(0.5);
        expect(hub.chapter.state).not.toBe('investigating');
        expect(hub.world.backlog).toBeLessThan(1);
        expect(status()).toMatch(/running/);
    });

    it('goes on to the yards: replay the log from where the index stopped', () => {
        const hub = at('yards');
        expect(hub.exec('cat', ['/srv/index.meta']).lines.join(' ')).toMatch(/applied: 410.*870 entries behind/);
        expect(hub.exec('replay', ['nothing']).error).toMatch(/no such log/);
        expect(hub.exec('replay', ['orders', '--from', '99999']).error).toMatch(/whole number/);
        expect(hub.chapter.state).toBe('investigating');
        expect(hub.exec('replay', ['orders']).lines[0]).toMatch(/from offset 410: 870 entries/);
        expect(hub.chapter.state).toBe('solved');
        // replaying again, from anywhere, gives the same view
        expect(hub.exec('replay', ['orders', '--from', '0']).lines[0]).toMatch(/1280 entries/);
    });

    it('goes on to the tower: a key that anyone can read is not a key', () => {
        const hub = at('keyway');
        const key = '/home/visitor/.ssh/id_tower';
        expect(hub.exec('cat', ['/etc/tower.conf']).lines.join(' ')).toMatch(/id_tower/);
        expect(hub.exec('ls', ['/home/visitor/.ssh', '-l']).lines[0]).toMatch(/^-rw-r--r-- visitor id_tower/);
        expect(hub.exec('ssh', ['tower']).error).toMatch(/Permission denied/);
        expect(hub.exec('ssh', ['-i', '/home/visitor/.ssh/none', 'tower']).error).toMatch(/not accessible/);
        expect(hub.exec('ssh', ['-i', key, 'tower']).error).toMatch(/Permissions 0644 .* too open/);
        expect(hub.exec('chmod', ['999', key]).error).toMatch(/invalid mode/);
        expect(hub.exec('chmod', ['600', '/nowhere']).error).toMatch(/No such file/);
        expect(hub.puzzle!.step).toBe('mode');
        expect(hub.exec('chmod', ['600', key]).lines[0]).toMatch(/changed to 600/);
        expect(hub.exec('ls', ['/home/visitor/.ssh', '-l']).lines[0]).toMatch(/^-rw------- /);
        expect(hub.puzzle!.step).toBe('ssh');
        expect(hub.exec('ssh', ['-i', key, 'tower']).lines[0]).toMatch(/control plane/);
        expect(hub.chapter.state).toBe('solved');
    });

    it('ends at the summit of the tower, and can come down again', () => {
        const hub = at('keyway');
        const spoken: string[] = [];
        hub.onSaid((lines) => spoken.push(...lines));
        hub.skip();
        hub.arrived('plaza:tower');
        expect(spoken.join(' ')).toMatch(/'climb'/);
        expect(hub.chapter.state).toBe('there');
        hub.departed('plaza:tower');
        // walking, the way behind has sunk to what is near
        expect(rising.keyway.whole).toBe(false);
        hub.arrived('summit:tower');
        expect(hub.path()[0]).toBe('hub:finale');
        expect(spoken.join(' ')).toMatch(/The summit/);
        // from the top, everything opened stands at once, as the crew says
        expect(Object.values(rising).every((w) => w.whole)).toBe(true);
        hub.departed('summit:tower');
        expect(hub.path()[0]).toBe('hub:chapter');
        expect(rising.keyway.whole).toBe(false);
    });

    it('keeps the crossing in hand when the visitor goes to a door and comes back', () => {
        const hub = at('lift');
        hub.arrived('door:about');
        expect(hub.path()[0]).toBe('hub:at-door');
        // what is up sinks out of the door's way, and comes back when the visitor leaves
        expect(rising.causeway.aside).toBe(true);
        expect(hub.puzzle!.spec.id).toBe('lift');
        expect(hub.hint()[0]).not.toMatch(/nothing is wrong/);
        hub.departed('door:about');
        expect(hub.path()[0]).toBe('hub:chapter');
        expect(rising.causeway.aside).toBe(false);
        hub.exec('systemctl', ['start', 'power']);
        hub.exec('systemctl', ['start', 'lift']);
        expect(hub.chapter.state).toBe('solved');
    });

    it('takes a door in the ward a way leads to as getting there', () => {
        const hub = fresh();
        hub.skip();
        hub.departed('plaza:harbour');
        hub.arrived('door:about');
        expect(hub.puzzle!.spec.id).toBe('lift');
    });

    it('catches up with a ghost that went through several ways at once, saying nothing of them', () => {
        const hub = fresh(true);
        const spoken: string[] = [];
        hub.onSaid((lines) => spoken.push(...lines));
        expect(hub.gate('plaza:harbour', 'plaza:cache-market')).toBeUndefined();
        spoken.length = 0;
        hub.departed('plaza:harbour');
        hub.arrived('plaza:cache-market');
        expect(hub.puzzle!.spec.id).toBe('ledger');
        expect(hub.chapter.state).toBe('investigating');
        expect(spoken.join(' ')).not.toMatch(/car is coming|It answered/);
        expect(spoken.join(' ')).toMatch(/Ledger Quarter/);
    });

    it('points out a ward’s building once, the first time it is reached', () => {
        const hub = fresh();
        const spoken: string[] = [];
        hub.onSaid((lines) => spoken.push(...lines));
        hub.skip();
        hub.arrived('plaza:edge');
        hub.arrived('plaza:edge');
        expect(spoken.filter((l) => /reach The Registry.*'go about'/.test(l))).toHaveLength(1);
    });

    it('says what each ward is the first time it is stood in, and again on a new visit', () => {
        const hub = fresh();
        const spoken: string[] = [];
        hub.onSaid((lines) => spoken.push(...lines));
        hub.skip();
        hub.arrived('plaza:edge');
        hub.arrived('plaza:edge');
        expect(spoken.filter((l) => l === WARD_TALK.edge)).toHaveLength(1);
        hub.reset();
        hub.welcome();
        hub.skip();
        hub.arrived('plaza:edge');
        expect(spoken.filter((l) => l === WARD_TALK.edge)).toHaveLength(2);
    });

    it('has a word for every ward on the road, naming no employer', () => {
        for (const ward of WALKABLE.filter((w) => w !== 'harbour')) expect(WARD_TALK[ward], ward).toMatch(/^\[(ORIN|VESPER)\] /);
        const talk = Object.values(WARD_TALK).join(' ').toLowerCase();
        for (const job of RESUME.experience) expect(talk).not.toContain(job.company.toLowerCase());
    });

    it('tells where the way leads as what was in it is fixed, and not of what a ghost opened', () => {
        const hub = fresh();
        const toward: string[] = [];
        hub.onSolved((name) => toward.push(name));
        hub.exec('mount', ['/mnt/causeway']);
        expect(toward).toEqual(['edge']);
        const ghosted = fresh(true);
        const told: string[] = [];
        ghosted.onSolved((name) => told.push(name));
        ghosted.gate('plaza:harbour', 'plaza:cache-market');
        told.length = 0;
        ghosted.departed('plaza:harbour');
        ghosted.arrived('plaza:cache-market');
        expect(told).toEqual([]);
    });

    it('knows where the journey leads, for the signal', () => {
        const hub = fresh();
        expect(hub.next()).toBe('harbour');
        hub.skip();
        expect(hub.next()).toBe('edge');
        hub.arrived('plaza:edge');
        expect(hub.next()).toBe('edge');
        const last = at('keyway');
        last.skip();
        last.arrived('plaza:tower');
        expect(last.next()).toBe('tower');
        last.arrived('summit:tower');
        expect(last.next()).toBeUndefined();
    });

    it('takes the last chapter from wherever the visitor is: the puzzle is only a machine', () => {
        const hub = at('keyway');
        expect(hub.puzzle!.spec.id).toBe('keyway');
        // the way to the tower is shut until it is solved, and says what to do
        expect(hub.gate('plaza:service-row', 'plaza:tower')).toMatch(/under the water/);
        expect(hub.gate('plaza:derived-yards', 'plaza:tower')).toMatch(/key/);
    });
});

describe('the paths the city’s machine answers for', () => {
    it('is its own corners, and of /home only the tower puzzle’s key, never the owner’s home or yours', () => {
        for (const path of ['/etc/fstab', '/mnt/causeway', '/dev/sdb', '/var/log', '/home/visitor/.ssh/id_tower']) expect(owns(path), path).toBe(true);
        for (const path of ['/home', '/home/tyler', '/home/tyler/skills', '/home/neon_hound.a0', '/']) expect(owns(path), path).toBe(false);
    });
});
