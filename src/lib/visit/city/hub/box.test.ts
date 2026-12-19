import { describe, expect, it } from 'vitest';
import { HubBox, owns } from './box';

describe('owns', () => {
    it('claims the machine’s corners of the tree and the visitor’s own home, and not the résumé’s', () => {
        for (const path of ['/etc', '/etc/fstab', '/mnt/causeway', '/dev', '/var/log', '/srv', '/home/visitor/.ssh/id_tower']) expect(owns(path), path).toBe(true);
        for (const path of ['/home/tyler', '/home/tyler/about', '/', '/home', '/homework']) expect(owns(path), path).toBe(false);
    });

    it('reads a path as the shell would, with dots and doubled slashes', () => {
        expect(owns('/etc/../etc//fstab')).toBe(true);
        expect(owns('/etc/../home/tyler')).toBe(false);
        expect(owns('/mnt/./causeway/')).toBe(true);
    });
});

describe('HubBox files', () => {
    it('lists the root, and says when a path is not there', () => {
        const box = new HubBox();

        expect(box.ls('/').lines).toEqual(['dev', 'etc', 'home', 'mnt', 'srv', 'var']);
        expect(box.ls('/nowhere').error).toContain('no such file or directory');
    });

    it('shows a mode for each file with -l, the usual unless changed', () => {
        const box = new HubBox();
        const before = box.ls('/home/visitor/.ssh', true).lines[0];
        box.chmod(['600', '/home/visitor/.ssh/id_tower']);
        const after = box.ls('/home/visitor/.ssh', true).lines[0];

        expect(before).toContain('-rw-r--r--');
        expect(after).toContain('-rw-------');
    });

    it('refuses a chmod with the wrong arguments, a bad mode, or nothing to change', () => {
        const box = new HubBox();

        expect(box.chmod(['600']).error).toContain('usage');
        expect(box.chmod(['9z9', '/etc/fstab']).error).toContain('invalid mode');
        expect(box.chmod(['600', '/etc/none']).error).toContain('No such file');
    });

    it('remembers what has been read and run', () => {
        const box = new HubBox();
        box.ls('/var/log');
        box.chmod(['600', '/etc/fstab']);

        expect(box.seen.has('/var/log')).toBe(true);
        expect(box.ran.has('chmod')).toBe(true);
    });
});

describe('HubBox mounts', () => {
    it('starts with only the root mounted, and lists it', () => {
        const box = new HubBox();

        expect(box.mounts.size).toBe(1);
        expect(box.mount([]).lines).toEqual(['/dev/sda1 on / type ext4 (rw)']);
    });

    it('mounts a device on a point once, and refuses it twice either way', () => {
        const box = new HubBox();

        expect(box.mount(['/dev/causeway', '/mnt/causeway']).lines[0]).toBe('/dev/causeway mounted on /mnt/causeway');
        expect(box.mounted('/dev/causeway', '/mnt/causeway')).toBe(true);
        expect(box.mount(['/dev/causeway', '/mnt/spare']).error).toContain('already mounted');
        expect(box.mount(['/dev/causeway', '/mnt/causeway']).error).toContain('already mounted');
    });

    it('refuses a device or a point that does not exist', () => {
        const box = new HubBox();

        expect(box.mount(['/dev/nope', '/mnt/causeway']).error).toContain('special device does not exist');
        expect(box.mount(['/dev/causeway', '/mnt/nope']).error).toContain('mount point does not exist');
        expect(box.mount(['a', 'b', 'c']).error).toContain('usage');
        expect(box.mount(['/mnt/unknown']).error).toContain('fstab');
    });

    it('lets the files of a volume be seen only while it is mounted', () => {
        const box = new HubBox();

        expect(box.ls('/mnt/causeway').lines).toEqual(['(empty)']);
        box.mount(['/dev/causeway', '/mnt/causeway']);
        expect(box.ls('/mnt/causeway').lines).not.toEqual(['(empty)']);
    });

    it('unmounts by point or device, and never the root', () => {
        const box = new HubBox();
        box.mount(['/dev/causeway', '/mnt/causeway']);

        expect(box.umount(['/dev/causeway']).lines[0]).toContain('unmounted');
        expect(box.umount(['/mnt/causeway']).error).toContain('not mounted');
        expect(box.umount(['/']).error).toContain('busy');
        expect(box.umount([]).error).toContain('usage');
    });

    it('puts everything back on a reset', () => {
        const box = new HubBox();
        box.mount(['/dev/causeway', '/mnt/causeway']);
        box.chmod(['600', '/etc/fstab']);
        box.reset();

        expect(box.mounts.size).toBe(1);
        expect(box.ran.size).toBe(0);
    });
});

describe('HubBox ssh', () => {
    it('wants one host, called tower, and a key to get in', () => {
        const box = new HubBox();

        expect(box.ssh([]).error).toContain('usage');
        expect(box.ssh(['moon']).error).toContain('Could not resolve');
        expect(box.ssh(['tower']).error).toContain('Permission denied');
        expect(box.ssh(['-i', '/home/visitor/.ssh/none', 'tower']).error).toContain('not accessible');
    });

    it('refuses a private key that others can read, and takes it once only the owner can', () => {
        const box = new HubBox();
        const key = '/home/visitor/.ssh/id_tower';
        const open = box.ssh(['-i', key, 'tower']);
        box.chmod(['600', key]);
        const closed = box.ssh(['-i', key, 'tower']);

        expect(open.error).toBeDefined();
        expect(closed.error).toBeUndefined();
    });
});

describe('HubBox canal', () => {
    it('fills while the producer runs and the consumer is stuck', () => {
        const box = new HubBox();
        const start = box.backlog;
        box.tick(5);

        expect(box.backlog).toBeGreaterThan(start);
    });

    it('still fills when the consumer is unstuck, for it drains slower than the producer sends', () => {
        const box = new HubBox();
        box.stuck = false;
        const start = box.backlog;
        box.tick(5);

        expect(box.backlog).toBeGreaterThan(start);
    });

    it('drains once the producer is stopped and the consumer is free, and never below nothing or over its cap', () => {
        const box = new HubBox();
        box.stuck = false;
        box.active.delete('producer');
        const full = box.backlog;
        box.tick(2);
        expect(box.backlog).toBeLessThan(full);
        for (let i = 0; i < 100; i++) box.tick(1);
        expect(box.backlog).toBe(0);
        box.stuck = true;
        box.active.add('producer');
        for (let i = 0; i < 100; i++) box.tick(1);

        expect(box.backlog).toBeLessThanOrEqual(9000);
    });

    it('counts the replicas that are up, for a quorum of two of three', () => {
        const box = new HubBox();
        expect(box.quorum()).toBe(0);
        box.active.add('ledger@a');
        box.active.add('ledger@b');

        expect(box.quorum()).toBe(2);
    });
});
